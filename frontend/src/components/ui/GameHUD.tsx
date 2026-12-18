import { motion } from 'framer-motion';
import {
  Award,
  ClipboardCheck,
  Compass,
  Crown,
  Flame,
  Gift,
  GitBranch,
  Globe,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Video,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useGamification } from '../../context/GamificationContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import type { SupportedLanguage } from '../../i18n/i18n';
import { DailyRewardModal } from '../game/DailyRewardModal';
import { AnimatedBackdrop } from './AnimatedBackdrop';

interface AppChromeProps {
  apiState: 'checking' | 'online' | 'offline';
  children: ReactNode;
}

/**
 * Dual-skin application shell with strict role isolation:
 * - LEARNER accounts see XP bar, Level Shield, Rank Crest, Streak flame counter, and the Daily Reward chest
 *   (which immediately hides from the top HUD once claimed for today).
 * - INSTRUCTOR / ADMIN / PROCTOR / PEDAGOGICAL_MANAGER accounts see a clean, focused academic/staff HUD
 *   with ZERO player XP bars, streaks, or reward chests.
 */
export function GameHUD({ apiState, children }: AppChromeProps) {
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const { user, logout, syncLanguagePreference } = useAuth();
  const { profile, rewardsStatus } = useGamification();
  const location = useLocation();
  const [dailyModalOpen, setDailyModalOpen] = useState(false);

  const currentLang: SupportedLanguage = i18n.language === 'fr' ? 'fr' : 'en';
  const isLearner = user?.role === 'LEARNER';
  const canManage =
    user?.role === 'INSTRUCTOR' || user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';

  const handleLanguageSwitch = () => {
    const nextLang: SupportedLanguage = currentLang === 'en' ? 'fr' : 'en';
    void syncLanguagePreference(nextLang);
  };

  // Hydrated from Player Profile API (LEARNER only)
  const playerLevel = profile?.level ?? 1;
  const currentXp = profile?.xp ?? 0;
  const floorXp = profile?.currentLevelFloorXp ?? 0;
  const nextLevelXp = profile?.nextLevelXp ?? 250;
  const xpSpan = Math.max(1, nextLevelXp - floorXp);
  const xpPercent = Math.min(100, Math.round(((currentXp - floorXp) / xpSpan) * 100));
  const rankLabel = t(`ranks.${profile?.rankTier ?? 'BRONZE'}`);
  const loginStreak = rewardsStatus?.loginStreak ?? profile?.loginStreak ?? 0;

  // Hide top HUD daily reward button immediately once claimed for today!
  const showHudDailyChest = Boolean(isLearner && rewardsStatus && !rewardsStatus.dailyLoginClaimed);

  const initials = (user?.fullName || 'EF')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    {
      to: '/',
      label: isGameSkin ? t('nav.worldMap') : t('nav.dashboardAcademic'),
      icon: isGameSkin ? Compass : LayoutDashboard,
    },
    {
      to: '/skill-tree',
      label: t('nav.skillTree'),
      icon: GitBranch,
    },
    {
      to: '/exams',
      label: isGameSkin ? t('nav.arenaExams') : t('nav.exams'),
      icon: isGameSkin ? Swords : ClipboardCheck,
    },
    {
      to: '/classrooms',
      label: isGameSkin ? t('nav.classroomsGame', 'Live Hall') : t('nav.classrooms', 'Classrooms'),
      icon: Video,
    },
    {
      to: '/certificates',
      label: t('nav.certificates', 'Certificates'),
      icon: GraduationCap,
    },
    ...(isLearner
      ? [
          {
            to: '/shop',
            label: isGameSkin ? t('nav.shopGame', 'Armory Shop') : t('nav.shop', 'Rewards Shop'),
            icon: ShoppingBag,
          },
        ]
      : []),
    ...(canManage
      ? [
          {
            to: '/manage',
            label: isGameSkin ? t('nav.guildHall') : t('nav.manage'),
            icon: isGameSkin ? Crown : Shield,
          },
        ]
      : []),
    {
      to: '/settings',
      label: t('nav.settings'),
      icon: Settings,
    },
  ];

  const isRouteActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  if (isGameSkin) {
    return (
      <div className="relative flex min-h-screen flex-col">
        <AnimatedBackdrop variant="global" accent="game" />
        {/* Persistent Top Adventure HUD */}
        <header className="sticky top-0 z-40 border-b-4 border-sky-800/80 bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#0369A1] text-white shadow-lg">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            {/* Left: Learner Avatar+Level+XP+Rank OR Clean Staff Identity */}
            <div className="flex items-center gap-3">
              <Link to="/" className="group flex items-center gap-2.5">
                <div className="relative">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-400 via-orange-400 to-rose-500 font-display text-sm font-bold text-white shadow-md">
                    {initials}
                  </div>
                  {isLearner && (
                    <span
                      title={`Level ${playerLevel}`}
                      data-testid="hud-level-shield"
                      className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 font-display text-[10px] font-bold text-white shadow"
                    >
                      {playerLevel}
                    </span>
                  )}
                </div>

                <div className="hidden sm:block">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold leading-none">
                      {user?.fullName}
                    </span>
                    {isLearner ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-200">
                        <Award className="h-3 w-3" />
                        {rankLabel}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/50 bg-white/15 px-2 py-0.5 text-[10px] font-bold text-sky-100">
                        <Shield className="h-3 w-3" />
                        {user ? t(`roles.${user.role}`) : ''}
                      </span>
                    )}
                  </div>

                  {isLearner ? (
                    /* Animated XP Bar (LEARNER only) */
                    <div className="mt-1.5 flex items-center gap-2" data-testid="hud-xp-bar">
                      <div className="h-2.5 w-32 overflow-hidden rounded-full border border-sky-200/40 bg-sky-950/70">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${xpPercent}%` }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}
                          className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400"
                        />
                      </div>
                      <span className="font-mono text-[10px] font-bold text-sky-100">
                        {currentXp}/{nextLevelXp} XP
                      </span>
                    </div>
                  ) : (
                    <p className="mt-0.5 text-[11px] font-medium text-sky-100/85">
                      {user?.establishmentName}
                    </p>
                  )}
                </div>
              </Link>
            </div>

            {/* Center: Tactile Icon-Based Game Navigation Tabs */}
            <nav className="flex flex-wrap items-center gap-1.5" aria-label="Main navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={
                      active
                        ? 'inline-flex items-center gap-1.5 rounded-xl border-b-4 border-amber-600 bg-gradient-to-b from-amber-300 to-amber-400 px-3 py-1.5 font-display text-xs font-bold text-amber-950 shadow'
                        : 'inline-flex items-center gap-1.5 rounded-xl border-b-4 border-sky-900/70 bg-sky-900/40 px-3 py-1.5 font-display text-xs font-semibold text-sky-100 transition hover:bg-sky-800/70 hover:text-white active:translate-y-0.5'
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Right: Streak Counter (LEARNER) + Claimable Daily Chest (hidden once claimed) + EN/FR + Sign Out */}
            <div className="relative flex items-center gap-2">
              {isLearner && (
                <span
                  data-testid="hud-streak-counter"
                  title={t('rewards.streakTooltip', { count: loginStreak })}
                  className="inline-flex items-center gap-1 rounded-xl border-b-4 border-orange-700/80 bg-gradient-to-b from-orange-400 to-rose-500 px-2.5 py-1.5 font-display text-xs font-extrabold text-white shadow"
                >
                  <Flame className="h-3.5 w-3.5 fill-amber-200 text-amber-100" />
                  <span>{loginStreak}</span>
                </span>
              )}

              {showHudDailyChest && (
                <motion.button
                  type="button"
                  animate={{ y: [0, -3, 0] }}
                  transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                  onClick={() => setDailyModalOpen(true)}
                  aria-label={t('hud.dailyChest')}
                  title={t('hud.dailyChest')}
                  data-testid="hud-daily-chest-btn"
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border-b-4 border-amber-700 bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 shadow hover:brightness-105"
                >
                  <Gift className="h-4 w-4" />
                  <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-emerald-400" />
                </motion.button>
              )}

              {/* 1-Click EN / FR Switcher */}
              <button
                type="button"
                onClick={handleLanguageSwitch}
                aria-label={t('nav.languageSwitcherLabel')}
                data-testid="language-switcher"
                className="inline-flex items-center gap-1 rounded-xl border-b-4 border-sky-950/70 bg-sky-950/50 px-2.5 py-1.5 font-display text-xs font-bold text-white hover:bg-sky-950/80"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                <span className={currentLang === 'en' ? 'underline underline-offset-2' : 'opacity-65'}>
                  EN
                </span>
                <span>/</span>
                <span className={currentLang === 'fr' ? 'underline underline-offset-2' : 'opacity-65'}>
                  FR
                </span>
              </button>

              <button
                type="button"
                onClick={() => void logout()}
                aria-label={t('nav.logout')}
                className="inline-flex items-center gap-1 rounded-xl border-b-4 border-rose-800/80 bg-rose-500/90 px-2.5 py-1.5 font-display text-xs font-bold text-white hover:bg-rose-500"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">{t('nav.logout')}</span>
              </button>
            </div>
          </div>
        </header>

        <div className="relative z-10 flex-1">{children}</div>

        <footer className="relative z-10 border-t-2 border-sky-200/80 bg-white/75 py-2.5 text-center text-xs font-semibold text-slate-500 backdrop-blur">
          {t('footer.complianceNote')}
        </footer>

        {dailyModalOpen && isLearner && (
          <DailyRewardModal onClose={() => setDailyModalOpen(false)} />
        )}
      </div>
    );
  }

  // CLASSIC MODERN LMS SKIN (Crisp #F5F7FA canvas, #FFFFFF top bar + left sidebar, #0056D2 accents)
  return (
    <div className="relative flex min-h-screen flex-col bg-[#F5F7FA] text-slate-900">
      <AnimatedBackdrop variant="global" accent="classic" />
      {/* Clean Modern LMS Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white">
        <div className="flex h-14 items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0056D2] text-white">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-sans text-base font-bold tracking-tight text-slate-900">
                {t('app.name')}
              </span>
            </Link>
            <span className="hidden text-xs text-slate-400 sm:inline">|</span>
            <span className="hidden text-xs font-medium text-slate-600 sm:inline">
              {user?.establishmentName}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Compact Academic Gamification Telemetry (LEARNER only; hidden for Professors/Staff) */}
            {isLearner && (
              <>
                <span
                  data-testid="hud-streak-counter"
                  title={t('rewards.streakTooltip', { count: loginStreak })}
                  className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700"
                >
                  <Flame className="h-3.5 w-3.5 text-orange-500" />
                  <span>{loginStreak}d</span>
                </span>

                {showHudDailyChest && (
                  <button
                    type="button"
                    onClick={() => setDailyModalOpen(true)}
                    data-testid="hud-daily-chest-btn"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <Gift className="h-3.5 w-3.5 text-amber-600" />
                    <span className="hidden sm:inline">{t('hud.dailyChest')}</span>
                  </button>
                )}

                <div
                  data-testid="classic-xp-pill"
                  className="hidden items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-slate-700 md:inline-flex"
                >
                  <span className="font-semibold text-[#0056D2]">Lv. {playerLevel}</span>
                  <span className="text-slate-300">•</span>
                  <span>{currentXp} XP</span>
                  <span className="text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <Award className="h-3.5 w-3.5" />
                    {rankLabel}
                  </span>
                </div>
              </>
            )}

            {/* API status indicator */}
            <span
              data-testid="api-status-pill"
              className="hidden items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 lg:inline-flex"
            >
              <span
                className={
                  apiState === 'online'
                    ? 'h-2 w-2 rounded-full bg-emerald-500'
                    : apiState === 'checking'
                      ? 'h-2 w-2 animate-pulse rounded-full bg-amber-500'
                      : 'h-2 w-2 rounded-full bg-rose-500'
                }
              />
              {apiState === 'online'
                ? t('nav.apiOnline')
                : apiState === 'checking'
                  ? t('nav.apiChecking')
                  : t('nav.apiOffline')}
            </span>

            {/* 1-Click EN / FR Switcher */}
            <button
              type="button"
              onClick={handleLanguageSwitch}
              aria-label={t('nav.languageSwitcherLabel')}
              data-testid="language-switcher"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5 text-[#0056D2]" aria-hidden="true" />
              <span className={currentLang === 'en' ? 'text-[#0056D2] underline' : 'opacity-60'}>
                EN
              </span>
              <span>/</span>
              <span className={currentLang === 'fr' ? 'text-[#0056D2] underline' : 'opacity-60'}>
                FR
              </span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              aria-label={t('nav.logout')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-300 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t('nav.logout')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Body with Classic Left Sidebar */}
      <div className="flex flex-1">
        <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#E2E8F0] bg-white p-4 md:flex">
          <div className="space-y-1">
            <div className="mb-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="text-xs font-semibold text-slate-900">{user?.fullName}</p>
              <p className="text-[11px] text-slate-500">{user ? t(`roles.${user.role}`) : ''}</p>
            </div>

            <nav className="space-y-1" aria-label="Sidebar navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={
                      active
                        ? 'flex items-center gap-2.5 rounded-lg bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#0056D2]'
                        : 'flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Sleek Academic Progress & Rewards Summary (LEARNER only) */}
          {isLearner && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                <span>{t('hud.progressSummary')}</span>
                <span className="text-[#0056D2]">Lv. {playerLevel}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  style={{ width: `${xpPercent}%` }}
                  className="h-full rounded-full bg-[#0056D2]"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {currentXp} / {nextLevelXp} XP
                </span>
                <span className="font-medium text-amber-700">{rankLabel}</span>
              </div>
            </div>
          )}
        </aside>

        {/* Mobile Bottom-Friendly Quick Nav + Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <nav className="flex items-center gap-1 overflow-x-auto border-b border-[#E2E8F0] bg-white px-3 py-2 md:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={
                    active
                      ? 'inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-semibold text-[#0056D2]'
                      : 'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600'
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="relative z-10 flex-1">{children}</div>

          <footer className="relative z-10 border-t border-[#E2E8F0] bg-white py-2.5 text-center text-xs text-slate-500">
            {t('footer.complianceNote')}
          </footer>
        </div>
      </div>

      {dailyModalOpen && isLearner && (
        <DailyRewardModal onClose={() => setDailyModalOpen(false)} />
      )}
    </div>
  );
}
