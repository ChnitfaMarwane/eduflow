import { BookOpen, ClipboardCheck, Gamepad2, GitBranch, Globe, LayoutDashboard, LogOut, Settings2, Sparkles } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import type { SupportedLanguage } from '../../i18n/i18n';

interface NavbarProps {
  apiState: 'checking' | 'online' | 'offline';
}

export function Navbar({ apiState }: NavbarProps) {
  const { t, i18n } = useTranslation();
  const { isGameMode, toggleMode } = useThemeMode();
  const { user, logout, syncLanguagePreference } = useAuth();
  const location = useLocation();

  const currentLang: SupportedLanguage = i18n.language === 'fr' ? 'fr' : 'en';
  const canManage =
    user?.role === 'INSTRUCTOR' || user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';

  const handleLanguageSwitch = () => {
    const nextLang: SupportedLanguage = currentLang === 'en' ? 'fr' : 'en';
    void syncLanguagePreference(nextLang);
  };

  const navLinkClass = (path: string) => {
    const active = location.pathname === path;
    if (isGameMode) {
      return active
        ? 'inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/20 px-3 py-1.5 text-xs font-bold text-indigo-200 border border-indigo-500/40'
        : 'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800/80 hover:text-white';
    }
    return active
      ? 'inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white'
      : 'inline-flex items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-slate-900 hover:bg-slate-100';
  };

  return (
    <header
      className={
        isGameMode
          ? 'sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-lg'
          : 'sticky top-0 z-40 border-b-2 border-slate-900 bg-white'
      }
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand + Primary Nav */}
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div
              className={
                isGameMode
                  ? 'flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-emerald-400 text-white shadow-lg shadow-indigo-500/30'
                  : 'flex h-9 w-9 items-center justify-center rounded-lg border-2 border-slate-900 bg-slate-900 text-white'
              }
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">{t('app.name')}</span>
          </Link>

          {user && (
            <nav className="flex items-center gap-1.5" aria-label="Main navigation">
              <Link to="/" className={navLinkClass('/')}>
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>{isGameMode ? t('nav.dashboard') : t('nav.dashboardAcademic')}</span>
              </Link>
              <Link to="/skill-tree" className={navLinkClass('/skill-tree')}>
                <GitBranch className="h-4 w-4" aria-hidden="true" />
                <span>{t('nav.skillTree')}</span>
              </Link>
              <Link to="/exams" className={navLinkClass('/exams')}>
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                <span>{t('nav.exams')}</span>
              </Link>
              {canManage && (
                <Link to="/manage" className={navLinkClass('/manage')}>
                  <Settings2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t('nav.manage')}</span>
                </Link>
              )}
            </nav>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* API Health Pill */}
          <span
            data-testid="api-status-pill"
            className={
              apiState === 'online'
                ? isGameMode
                  ? 'hidden items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 lg:inline-flex'
                  : 'hidden items-center gap-1.5 rounded-md border-2 border-emerald-800 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 lg:inline-flex'
                : apiState === 'checking'
                  ? isGameMode
                    ? 'hidden items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300 lg:inline-flex'
                    : 'hidden items-center gap-1.5 rounded-md border-2 border-amber-800 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 lg:inline-flex'
                  : isGameMode
                    ? 'hidden items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-300 lg:inline-flex'
                    : 'hidden items-center gap-1.5 rounded-md border-2 border-rose-800 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-900 lg:inline-flex'
            }
          >
            <span
              className={
                apiState === 'online'
                  ? 'h-2 w-2 rounded-full bg-emerald-400'
                  : apiState === 'checking'
                    ? 'h-2 w-2 animate-pulse rounded-full bg-amber-400'
                    : 'h-2 w-2 rounded-full bg-rose-500'
              }
            />
            {apiState === 'online'
              ? t('nav.apiOnline')
              : apiState === 'checking'
                ? t('nav.apiChecking')
                : t('nav.apiOffline')}
          </span>

          {/* Game / Academic Mode Toggle */}
          <button
            type="button"
            onClick={toggleMode}
            aria-label={t('nav.toggleModeLabel')}
            data-testid="theme-mode-toggle"
            className={
              isGameMode
                ? 'inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:text-white'
                : 'inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-900 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-slate-200'
            }
          >
            {isGameMode ? (
              <>
                <Gamepad2 className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                <span>{t('nav.modeGame')}</span>
              </>
            ) : (
              <>
                <BookOpen className="h-4 w-4 text-slate-900" aria-hidden="true" />
                <span>{t('nav.modeAcademic')}</span>
              </>
            )}
          </button>

          {/* 1-Click EN / FR Switcher */}
          <button
            type="button"
            onClick={handleLanguageSwitch}
            aria-label={t('nav.languageSwitcherLabel')}
            data-testid="language-switcher"
            className={
              isGameMode
                ? 'inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/50 bg-indigo-600/20 px-3 py-1.5 text-xs font-bold text-indigo-100 transition hover:bg-indigo-600/40'
                : 'inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800'
            }
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span className={currentLang === 'en' ? 'underline underline-offset-2' : 'opacity-60'}>
              EN
            </span>
            <span aria-hidden="true">/</span>
            <span className={currentLang === 'fr' ? 'underline underline-offset-2' : 'opacity-60'}>
              FR
            </span>
          </button>

          {/* User Info + Logout */}
          {user && (
            <div className="flex items-center gap-2">
              <span
                className={
                  isGameMode
                    ? 'hidden rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-200 md:inline-flex'
                    : 'hidden rounded-lg border-2 border-slate-900 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-950 md:inline-flex'
                }
              >
                {user.fullName} · {t(`roles.${user.role}`)}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label={t('nav.logout')}
                className={
                  isGameMode
                    ? 'inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-rose-400 hover:text-rose-300'
                    : 'inline-flex items-center gap-1 rounded-lg border-2 border-slate-900 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100'
                }
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('nav.logout')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
