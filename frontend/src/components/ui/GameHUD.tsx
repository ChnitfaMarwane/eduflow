import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Bell,
  BookOpen,
  ClipboardCheck,
  Compass,
  Crown,
  Flame,
  Gamepad2,
  Gift,
  GitBranch,
  Globe,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Medal,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Swords,
  User,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useCloudTransition } from '../../context/CloudTransitionContext';
import { useGamification } from '../../context/GamificationContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import type { SupportedLanguage } from '../../i18n/i18n';
import { curriculumApi } from '../../services/curriculumApi';
import type { CourseSummary } from '../../types/eduflow';
import { DailyRewardModal } from '../game/DailyRewardModal';
import { AnimatedBackdrop } from './AnimatedBackdrop';

interface AppChromeProps {
  apiState: 'checking' | 'online' | 'offline';
  children: ReactNode;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

/**
 * Dual-skin application shell with strict role isolation:
 * - Far Left: EduFlow Logo + "EduFlow"
 * - Far Right: [Course Search] [Notifications] [Streak] [User Avatar Menu]
 *   User Menu includes: View Profile, Manage Account, Game Mode Switch, Badges, Rewards, and Logout.
 */
export function GameHUD({ apiState, children }: AppChromeProps) {
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const { user, logout, syncLanguagePreference } = useAuth();
  const { triggerWarpOutAndRun } = useCloudTransition();
  const { profile, rewardsStatus, syncUiSkinPreference } = useGamification();
  const location = useLocation();
  const navigate = useNavigate();

  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);

  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const currentLang: SupportedLanguage = i18n.language === 'fr' ? 'fr' : 'en';
  const isLearner = user?.role === 'LEARNER';
  const canManage =
    user?.role === 'INSTRUCTOR' || user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';

  const handleLogout = () => {
    setUserMenuOpen(false);
    const accent = isLearner ? 'student' : 'professor';
    void triggerWarpOutAndRun(logout, accent);
  };

  const handleLanguageSwitch = () => {
    const nextLang: SupportedLanguage = currentLang === 'en' ? 'fr' : 'en';
    void syncLanguagePreference(nextLang);
  };

  // Close popovers on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setNotifOpen(false);
        setSearchOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Load courses when Search modal opens
  useEffect(() => {
    if (!searchOpen) return;
    window.setTimeout(() => searchInputRef.current?.focus(), 40);
    if (courses.length > 0) return;

    let active = true;
    setLoadingCourses(true);
    void curriculumApi
      .listCourses()
      .then((list) => {
        if (active) setCourses(list);
      })
      .catch(() => {
        // ignore offline
      })
      .finally(() => {
        if (active) setLoadingCourses(false);
      });
    return () => {
      active = false;
    };
  }, [searchOpen, courses.length]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return courses.slice(0, 6);
    return courses
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          (c.description ?? '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [courses, searchQuery]);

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

  const notifications: NotificationItem[] = useMemo(() => {
    const list: NotificationItem[] = [];
    if (showHudDailyChest) {
      list.push({
        id: 'daily-chest',
        title: t('hud.dailyChest'),
        body: t('hud.dailyChestDesc'),
        time: t('notifications.justNow', 'Just now'),
        unread: !notificationsRead,
      });
    }
    if (isLearner && loginStreak > 0) {
      list.push({
        id: 'streak-live',
        title: t('notifications.streakTitle', 'Streak Active!'),
        body: t('notifications.streakBody', `You are on a ${loginStreak}-day learning streak. Keep going!`),
        time: t('notifications.today', 'Today'),
        unread: !notificationsRead,
      });
    }
    list.push({
      id: 'welcome-courses',
      title: t('notifications.catalogTitle', 'Courses Ready'),
      body: t('notifications.catalogBody', 'Use the search bar anytime to jump straight into a course.'),
      time: t('notifications.earlier', 'Earlier'),
      unread: false,
    });
    return list;
  }, [showHudDailyChest, isLearner, loginStreak, notificationsRead, t]);

  const unreadCount = notifications.filter((n) => n.unread).length;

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
      icon: Award,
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
  ];

  const isRouteActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  /** Shared Right-Side Action Cluster: [Search] [Notifications] [Streak] [User Avatar Menu] */
  const renderRightCluster = () => (
    <div className="relative flex items-center gap-2">
      {/* Classic XP Pill (kept visible in Classic skin for learners) */}
      {!isGameSkin && isLearner && (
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
      )}

      {/* 1. Course Search Icon */}
      <button
        type="button"
        onClick={() => {
          setSearchOpen(true);
          setNotifOpen(false);
          setUserMenuOpen(false);
        }}
        aria-label={t('nav.searchCourses', 'Search courses')}
        title={t('nav.searchCourses', 'Search courses (Ctrl+K)')}
        data-testid="hud-search-btn"
        className={
          isGameSkin
            ? 'flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-sky-600 active:translate-y-0.5'
            : 'flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#0056D2]'
        }
      >
        <Search className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* 2. Notification Bell + Popover */}
      <div className="relative" ref={notifRef}>
        <button
          type="button"
          onClick={() => {
            setNotifOpen((prev) => !prev);
            setUserMenuOpen(false);
          }}
          aria-label={t('nav.notifications', 'Notifications')}
          aria-expanded={notifOpen}
          data-testid="hud-notifications-btn"
          className={
            isGameSkin
              ? 'relative flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-sky-600 active:translate-y-0.5'
              : 'relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#0056D2]'
          }
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1 text-[9px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </button>

        <AnimatePresence>
          {notifOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              data-testid="hud-notifications-menu"
              className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="font-display text-xs font-bold text-slate-900">
                  {t('nav.notifications', 'Notifications')}
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setNotificationsRead(true)}
                    className="text-[11px] font-bold text-sky-600 hover:underline"
                  >
                    {t('notifications.markAllRead', 'Mark all read')}
                  </button>
                )}
              </div>
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {notifications.map((n) => (
                  <li
                    key={n.id}
                    className={`px-4 py-3 text-left transition hover:bg-slate-50 ${
                      n.unread ? 'bg-sky-50/50' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">{n.title}</p>
                      <span className="shrink-0 text-[10px] font-medium text-slate-400">
                        {n.time}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">{n.body}</p>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 3. Streak Counter (LEARNER) + Claimable Daily Chest */}
      {isLearner && (
        <span
          data-testid="hud-streak-counter"
          title={t('rewards.streakTooltip', { count: loginStreak })}
          className={
            isGameSkin
              ? 'inline-flex items-center gap-1 rounded-2xl border-2 border-orange-300 border-b-4 border-b-orange-400 bg-orange-50 px-2.5 py-1 font-display text-xs font-extrabold text-orange-600'
              : 'inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700'
          }
        >
          <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
          <span>{loginStreak}</span>
        </span>
      )}

      {showHudDailyChest && (
        <motion.button
          type="button"
          animate={isGameSkin ? { y: [0, -3, 0] } : undefined}
          transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
          onClick={() => setDailyModalOpen(true)}
          aria-label={t('hud.dailyChest')}
          title={t('hud.dailyChest')}
          data-testid="hud-daily-chest-btn"
          className={
            isGameSkin
              ? 'relative flex h-9 w-9 items-center justify-center rounded-2xl border-b-4 border-[#D99B00] bg-[#FFC800] text-amber-950 shadow-sm hover:brightness-105'
              : 'relative flex h-9 w-9 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
          }
        >
          <Gift className="h-4 w-4" />
          <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#58CC02]" />
        </motion.button>
      )}

      {/* 4. User Avatar & Rich Dropdown Menu (Far Right!) */}
      <div className="relative" ref={userMenuRef}>
        <button
          type="button"
          onClick={() => {
            setUserMenuOpen((prev) => !prev);
            setNotifOpen(false);
          }}
          aria-label={t('userMenu.openMenu', 'Open user menu')}
          aria-expanded={userMenuOpen}
          data-testid="user-menu-trigger"
          className="group relative flex items-center rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-400"
        >
          <div
            className={
              isGameSkin
                ? 'flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-sky-300 bg-gradient-to-br from-sky-400 to-indigo-500 font-display text-sm font-bold text-white shadow-sm transition group-hover:scale-105'
                : 'flex h-9 w-9 items-center justify-center rounded-full bg-[#0056D2] font-sans text-xs font-bold text-white shadow-sm transition group-hover:brightness-110'
            }
          >
            {initials}
          </div>
          {isLearner && (
            <span
              title={`Level ${playerLevel}`}
              data-testid="hud-level-shield"
              className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#58CC02] font-display text-[9px] font-bold text-white shadow"
            >
              {playerLevel}
            </span>
          )}
        </button>

        <AnimatePresence>
          {userMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              data-testid="user-dropdown-menu"
              className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-2xl"
            >
              {/* User Identity & XP Summary Header */}
              <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div
                    className={
                      isGameSkin
                        ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 font-display text-sm font-bold text-white'
                        : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0056D2] text-sm font-bold text-white'
                    }
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-slate-900">
                      {user?.fullName}
                    </p>
                    <p className="truncate text-[11px] font-medium text-slate-500">{user?.email}</p>
                  </div>
                </div>

                {isLearner && (
                  <div className="mt-3 space-y-1" data-testid="hud-xp-bar">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <Award className="h-3 w-3 text-amber-500" />
                        Lv. {playerLevel} · {rankLabel}
                      </span>
                      <span className="font-mono text-slate-500">
                        {currentXp}/{nextLevelXp} XP
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full border border-slate-200 bg-white">
                      <div
                        style={{ width: `${xpPercent}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#FFC800] via-amber-400 to-[#58CC02]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Menu Actions */}
              <div className="p-2 text-xs font-semibold text-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/profile');
                  }}
                  data-testid="user-menu-view-profile"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100"
                >
                  <User className="h-4 w-4 text-sky-600" />
                  <span>{t('userMenu.viewProfile', 'View Profile')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/account');
                  }}
                  data-testid="user-menu-manage-account"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100"
                >
                  <Settings className="h-4 w-4 text-slate-500" />
                  <span>{t('userMenu.manageAccount', 'Manage Account')}</span>
                </button>

                {/* Inline Game Mode Switch Button */}
                <div className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100">
                  <span className="flex items-center gap-2.5">
                    <Gamepad2 className="h-4 w-4 text-emerald-600" />
                    <span>{t('userMenu.gameMode', 'Game Mode')}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isGameSkin}
                    data-testid="user-menu-game-mode-toggle"
                    onClick={() => void syncUiSkinPreference(isGameSkin ? 'CLASSIC' : 'GAME')}
                    className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      isGameSkin ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        isGameSkin ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/profile?tab=badges');
                  }}
                  data-testid="user-menu-badges"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100"
                >
                  <Medal className="h-4 w-4 text-amber-500" />
                  <span>{t('userMenu.badges', 'Badges')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    if (isLearner) {
                      setDailyModalOpen(true);
                    } else {
                      navigate('/certificates');
                    }
                  }}
                  data-testid="user-menu-rewards"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left transition hover:bg-slate-100"
                >
                  <Gift className="h-4 w-4 text-violet-500" />
                  <span>{t('userMenu.rewards', 'Rewards')}</span>
                </button>

                {/* Language toggle row */}
                <button
                  type="button"
                  onClick={handleLanguageSwitch}
                  data-testid="language-switcher"
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-sky-500" />
                    <span>{t('settings.languageTitle', 'Language')}</span>
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-sky-700">
                    {currentLang.toUpperCase()}
                  </span>
                </button>
              </div>

              {/* Logout */}
              <div className="border-t border-slate-100 p-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  data-testid="user-menu-logout"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{t('nav.logout')}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  /** Shared Course Search Modal */
  const renderSearchModal = () => (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-20 backdrop-blur-sm"
          onClick={() => setSearchOpen(false)}
          data-testid="course-search-modal"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
              <Search className="h-5 w-5 text-sky-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('nav.searchCoursesPlaceholder', 'Search courses by title, code, or topic...')}
                className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-3">
              {loadingCourses ? (
                <p className="py-6 text-center text-xs font-medium text-slate-500">
                  {t('common.loading', 'Loading courses...')}
                </p>
              ) : filteredCourses.length === 0 ? (
                <p className="py-6 text-center text-xs font-medium text-slate-500">
                  {t('nav.noCoursesFound', 'No matching courses found.')}
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {filteredCourses.map((course) => (
                    <li key={course.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          navigate(`/courses/${course.id}`);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition hover:bg-sky-50"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                            <BookOpen className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">{course.title}</p>
                            <p className="truncate text-[11px] text-slate-500">
                              {course.code}
                              {course.description ? ` · ${course.description}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {t('common.open', 'Open')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (isGameSkin) {
    return (
      <div className="relative flex min-h-screen flex-col">
        <AnimatedBackdrop variant="global" accent="game" />
        {/* Clean Tactile Daylight Adventure Top Bar */}
        <header className="sticky top-0 z-40 border-b-2 border-slate-200 bg-white/95 text-slate-800 shadow-[0_3px_0_rgba(148,163,184,0.2)] backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            {/* Far Left: EduFlow Logo + "EduFlow" */}
            <Link to="/" className="group flex items-center gap-2.5" data-testid="hud-brand-logo">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-b-4 border-emerald-700 bg-gradient-to-br from-emerald-400 to-sky-500 text-white shadow-sm transition group-hover:scale-105">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                {t('app.name')}
              </span>
            </Link>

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
                        ? 'inline-flex items-center gap-1.5 rounded-2xl border-2 border-sky-400 border-b-4 border-b-sky-500 bg-sky-50 px-3 py-1.5 font-display text-xs font-bold text-sky-700'
                        : 'inline-flex items-center gap-1.5 rounded-2xl border-2 border-transparent px-3 py-1.5 font-display text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 active:translate-y-0.5'
                    }
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-sky-600' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Far Right: Search + Notifications + Streak + User Avatar Menu */}
            {renderRightCluster()}
          </div>
        </header>

        <div className="relative z-10 flex-1">{children}</div>

        <footer className="relative z-10 border-t-2 border-sky-200/80 bg-white/75 py-2.5 text-center text-xs font-semibold text-slate-500 backdrop-blur">
          {t('footer.complianceNote')}
        </footer>

        {renderSearchModal()}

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
            <Link to="/" className="flex items-center gap-2" data-testid="hud-brand-logo">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0056D2] text-white">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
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

            {renderRightCluster()}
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
                      : 'flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  }
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-[#0056D2]' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          <p className="border-t border-[#E2E8F0] pt-3 text-[10px] leading-relaxed text-slate-500">
            {t('footer.complianceNote')}
          </p>
        </aside>

        {/* Mobile Classic horizontal nav */}
        <div className="flex flex-1 flex-col">
          <nav
            aria-label="Mobile navigation"
            className="flex gap-1 overflow-x-auto border-b border-[#E2E8F0] bg-white px-3 py-2 md:hidden"
          >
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
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex-1">{children}</div>
        </div>
      </div>

      {renderSearchModal()}

      {dailyModalOpen && isLearner && (
        <DailyRewardModal onClose={() => setDailyModalOpen(false)} />
      )}
    </div>
  );
}
