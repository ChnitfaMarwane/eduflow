import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Lock,
  Medal,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GameCard } from '../components/ui/GameCard';
import { useAuth } from '../context/AuthContext';
import { useGamification } from '../context/GamificationContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { curriculumApi } from '../services/curriculumApi';
import type { CourseSummary } from '../types/eduflow';

interface ContributionDay {
  date: string;
  label: string;
  count: number;
  xp: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface BadgeDef {
  id: string;
  name: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  unlocked: boolean;
  progress: number;
  goal: number;
  icon: typeof Award;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a 52-week (364-day) GitHub-style learning activity calendar,
 * anchored to today and reflecting the user's real active streak at the end.
 */
function buildContributionWeeks(seedStr: string, streak: number, totalXp: number): ContributionDay[][] {
  let seed = 17731;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const rng = mulberry32(seed);

  const totalDays = 52 * 7;
  const today = new Date();
  const days: ContributionDay[] = [];
  const activityBias = Math.min(0.75, 0.25 + totalXp / 2500);

  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const isInCurrentStreak = i < Math.max(1, streak);
    let count = 0;
    if (isInCurrentStreak) {
      count = 2 + Math.floor(rng() * 7);
    } else if (rng() < activityBias) {
      count = 1 + Math.floor(rng() * 8);
    }

    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : 4;

    days.push({
      date: iso,
      label,
      count,
      xp: count * 25,
      level,
    });
  }

  const weeks: ContributionDay[][] = [];
  for (let w = 0; w < 52; w++) {
    weeks.push(days.slice(w * 7, w * 7 + 7));
  }
  return weeks;
}

export function ProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile, rewardsStatus } = useGamification();
  const { isGameSkin } = useThemeMode();
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [hoveredDay, setHoveredDay] = useState<ContributionDay | null>(null);

  const activeTab = searchParams.get('tab') === 'badges' ? 'badges' : 'overview';
  const isLearner = user?.role === 'LEARNER';

  const playerLevel = profile?.level ?? 1;
  const currentXp = profile?.xp ?? 0;
  const floorXp = profile?.currentLevelFloorXp ?? 0;
  const nextLevelXp = profile?.nextLevelXp ?? 250;
  const xpSpan = Math.max(1, nextLevelXp - floorXp);
  const xpPercent = Math.min(100, Math.round(((currentXp - floorXp) / xpSpan) * 100));
  const rankLabel = t(`ranks.${profile?.rankTier ?? 'BRONZE'}`);
  const loginStreak = rewardsStatus?.loginStreak ?? profile?.loginStreak ?? 0;
  const longestStreak = Math.max(loginStreak, rewardsStatus?.longestStreak ?? profile?.longestStreak ?? 0);
  const coins = profile?.coins ?? 0;

  useEffect(() => {
    let active = true;
    void curriculumApi
      .listCourses()
      .then((data) => {
        if (active) setCourses(data);
      })
      .catch(() => {
        // ignore offline fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const weeks = useMemo(
    () => buildContributionWeeks(user?.email ?? 'eduflow', loginStreak, currentXp),
    [user?.email, loginStreak, currentXp]
  );

  const totalActivitiesYear = useMemo(
    () => weeks.flat().reduce((acc, d) => acc + d.count, 0),
    [weeks]
  );

  const monthMarkers = useMemo(() => {
    const markers: Array<{ weekIdx: number; label: string }> = [];
    let lastMonth = -1;
    weeks.forEach((week, idx) => {
      const firstDay = week[0];
      if (!firstDay) return;
      const month = new Date(firstDay.date + 'T00:00:00').getMonth();
      if (month !== lastMonth) {
        markers.push({
          weekIdx: idx,
          label: new Date(firstDay.date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short' }),
        });
        lastMonth = month;
      }
    });
    return markers;
  }, [weeks]);

  const badges: BadgeDef[] = useMemo(
    () => [
      {
        id: 'first-quest',
        name: t('profile.badges.firstSteps', 'First Steps'),
        description: t('profile.badges.firstStepsDesc', 'Logged in and started your EduFlow learning journey.'),
        rarity: 'common',
        unlocked: true,
        progress: 1,
        goal: 1,
        icon: Sparkles,
      },
      {
        id: 'streak-3',
        name: t('profile.badges.streakSpark', 'Streak Igniter'),
        description: t('profile.badges.streakSparkDesc', 'Maintain a 3-day active study streak.'),
        rarity: 'common',
        unlocked: longestStreak >= 3,
        progress: Math.min(3, longestStreak),
        goal: 3,
        icon: Flame,
      },
      {
        id: 'streak-7',
        name: t('profile.badges.weekWarrior', '7-Day Warrior'),
        description: t('profile.badges.weekWarriorDesc', 'Reach a 7-day uninterrupted learning streak.'),
        rarity: 'rare',
        unlocked: longestStreak >= 7,
        progress: Math.min(7, longestStreak),
        goal: 7,
        icon: Zap,
      },
      {
        id: 'xp-500',
        name: t('profile.badges.scholar', 'Rising Scholar'),
        description: t('profile.badges.scholarDesc', 'Earn 500 total XP across courses and quests.'),
        rarity: 'rare',
        unlocked: currentXp >= 500,
        progress: Math.min(500, currentXp),
        goal: 500,
        icon: Star,
      },
      {
        id: 'boss-slayer',
        name: t('profile.badges.bossSlayer', 'Arena Challenger'),
        description: t('profile.badges.bossSlayerDesc', 'Complete a boss battle or graded arena exam.'),
        rarity: 'epic',
        unlocked: playerLevel >= 3,
        progress: Math.min(3, playerLevel),
        goal: 3,
        icon: Swords,
      },
      {
        id: 'grandmaster',
        name: t('profile.badges.grandmaster', 'EduFlow Legend'),
        description: t('profile.badges.grandmasterDesc', 'Reach Level 10 and unlock Diamond League.'),
        rarity: 'legendary',
        unlocked: playerLevel >= 10,
        progress: Math.min(10, playerLevel),
        goal: 10,
        icon: Crown,
      },
    ],
    [t, longestStreak, currentXp, playerLevel]
  );

  const initials = (user?.fullName || 'EF')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const levelColorClass = (level: 0 | 1 | 2 | 3 | 4) => {
    if (isGameSkin) {
      switch (level) {
        case 0:
          return 'bg-slate-100 border-slate-200/70';
        case 1:
          return 'bg-emerald-200 border-emerald-300/70';
        case 2:
          return 'bg-emerald-400 border-emerald-500/70';
        case 3:
          return 'bg-emerald-500 border-emerald-600/70';
        case 4:
          return 'bg-emerald-700 border-emerald-800/70';
      }
    }
    switch (level) {
      case 0:
        return 'bg-slate-100 border-slate-200/70';
      case 1:
        return 'bg-sky-200 border-sky-300/70';
      case 2:
        return 'bg-blue-400 border-blue-500/70';
      case 3:
        return 'bg-[#0056D2] border-blue-700/70';
      case 4:
        return 'bg-indigo-800 border-indigo-900/70';
    }
  };

  const rarityStyle = (rarity: BadgeDef['rarity']) => {
    switch (rarity) {
      case 'legendary':
        return 'border-amber-300 bg-amber-50 text-amber-800';
      case 'epic':
        return 'border-violet-300 bg-violet-50 text-violet-800';
      case 'rare':
        return 'border-sky-300 bg-sky-50 text-sky-800';
      default:
        return 'border-emerald-300 bg-emerald-50 text-emerald-800';
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8" data-testid="profile-page">
      {/* Profile Hero Card */}
      <GameCard variant="quest" className="p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div
                className={
                  isGameSkin
                    ? 'flex h-20 w-20 items-center justify-center rounded-3xl border-4 border-sky-200 bg-gradient-to-br from-sky-400 via-indigo-500 to-violet-500 font-display text-2xl font-bold text-white shadow-md'
                    : 'flex h-20 w-20 items-center justify-center rounded-2xl bg-[#0056D2] font-sans text-2xl font-bold text-white shadow-sm'
                }
              >
                {initials}
              </div>
              {isLearner && (
                <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#58CC02] font-display text-xs font-extrabold text-white shadow">
                  {playerLevel}
                </span>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  {user?.fullName}
                </h1>
                {isLearner ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    <Award className="h-3.5 w-3.5 text-amber-500" />
                    {rankLabel}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                    <Shield className="h-3.5 w-3.5" />
                    {user ? t(`roles.${user.role}`) : ''}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {user?.email} · {user?.establishmentName}
              </p>

              {isLearner && (
                <div className="mt-3 flex items-center gap-3">
                  <div className="h-3 w-48 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${xpPercent}%` }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-[#FFC800] via-amber-400 to-[#58CC02]"
                    />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-600">
                    {currentXp} / {nextLevelXp} XP
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'overview' })}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === 'overview'
                  ? isGameSkin
                    ? 'border-2 border-sky-400 border-b-4 bg-sky-50 text-sky-700'
                    : 'bg-[#0056D2] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t('profile.overviewTab', 'Overview & Calendar')}
            </button>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'badges' })}
              data-testid="profile-badges-tab"
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === 'badges'
                  ? isGameSkin
                    ? 'border-2 border-amber-400 border-b-4 bg-amber-50 text-amber-800'
                    : 'bg-[#0056D2] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Medal className="h-3.5 w-3.5" />
              {t('profile.badgesTab', 'Badges')} ({badges.filter((b) => b.unlocked).length}/{badges.length})
            </button>
            <Link
              to="/account"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              {t('userMenu.manageAccount', 'Manage Account')}
            </Link>
          </div>
        </div>
      </GameCard>

      {/* Key Stats Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <GameCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {t('profile.currentStreak', 'Current Streak')}
              </p>
              <p className="font-display text-xl font-extrabold text-slate-900">
                {loginStreak} {t('profile.days', 'days')}
              </p>
            </div>
          </div>
        </GameCard>

        <GameCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {t('profile.longestStreak', 'Longest Streak')}
              </p>
              <p className="font-display text-xl font-extrabold text-slate-900">
                {longestStreak} {t('profile.days', 'days')}
              </p>
            </div>
          </div>
        </GameCard>

        <GameCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {isLearner ? t('profile.totalXpCoins', 'XP & Coins') : t('profile.coursesManaged', 'Courses')}
              </p>
              <p className="font-display text-xl font-extrabold text-slate-900">
                {isLearner ? `${currentXp} XP · ${coins}` : courses.length}
              </p>
            </div>
          </div>
        </GameCard>

        <GameCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {t('profile.enrolledCourses', 'Active Courses')}
              </p>
              <p className="font-display text-xl font-extrabold text-slate-900">{courses.length}</p>
            </div>
          </div>
        </GameCard>
      </div>

      {activeTab === 'overview' ? (
        <>
          {/* GitHub-Style Learning Contribution Calendar */}
          <GameCard className="p-6" data-testid="profile-contribution-calendar">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-emerald-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  {t('profile.activityCalendarTitle', 'Learning Activity Calendar')}
                </h2>
              </div>
              <p className="text-xs font-semibold text-slate-500">
                {totalActivitiesYear} {t('profile.activitiesLastYear', 'learning activities in the last year')}
              </p>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="inline-block min-w-[720px]">
                {/* Month labels */}
                <div className="mb-1.5 ml-8 flex text-[10px] font-semibold text-slate-400">
                  {monthMarkers.map((m, idx) => {
                    const nextWeekIdx = monthMarkers[idx + 1]?.weekIdx ?? 52;
                    const span = Math.max(1, nextWeekIdx - m.weekIdx);
                    return (
                      <div
                        key={`${m.label}-${m.weekIdx}`}
                        style={{ width: `${span * 14}px` }}
                        className="shrink-0 truncate"
                      >
                        {m.label}
                      </div>
                    );
                  })}
                </div>

                {/* Day labels + 52-week heatmap grid */}
                <div className="flex gap-1.5">
                  <div className="flex w-6 flex-col justify-between py-0.5 text-[10px] font-medium text-slate-400">
                    <span>Mon</span>
                    <span>Wed</span>
                    <span>Fri</span>
                  </div>

                  <div className="flex gap-[3px]">
                    {weeks.map((week, wIdx) => (
                      <div key={wIdx} className="flex flex-col gap-[3px]">
                        {week.map((day) => (
                          <button
                            key={day.date}
                            type="button"
                            onMouseEnter={() => setHoveredDay(day)}
                            onFocus={() => setHoveredDay(day)}
                            aria-label={`${day.label}: ${day.count} activities`}
                            title={`${day.label}: ${day.count} activities (+${day.xp} XP)`}
                            className={`h-[11px] w-[11px] rounded-[2px] border transition-transform hover:scale-125 ${levelColorClass(
                              day.level
                            )}`}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer: hovered day detail + color intensity legend */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                {hoveredDay ? (
                  <strong className="font-semibold text-slate-800">
                    {hoveredDay.label}: {hoveredDay.count}{' '}
                    {t('profile.activitiesUnit', 'activities')} (+{hoveredDay.xp} XP)
                  </strong>
                ) : (
                  t('profile.calendarHoverHint', 'Hover any square to inspect daily XP and lessons.')
                )}
              </span>

              <div className="flex items-center gap-1 text-[11px]">
                <span>{t('profile.less', 'Less')}</span>
                {([0, 1, 2, 3, 4] as const).map((lvl) => (
                  <span
                    key={lvl}
                    className={`inline-block h-3 w-3 rounded-[2px] border ${levelColorClass(lvl)}`}
                  />
                ))}
                <span>{t('profile.more', 'More')}</span>
              </div>
            </div>
          </GameCard>

          {/* Two-Column Bottom: Featured Badges + Active Courses */}
          <div className="grid gap-6 lg:grid-cols-2">
            <GameCard className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                  <Medal className="h-4 w-4 text-amber-500" />
                  {t('profile.recentBadges', 'Earned Badges')}
                </h2>
                <button
                  type="button"
                  onClick={() => setSearchParams({ tab: 'badges' })}
                  className="text-xs font-bold text-sky-600 hover:underline"
                >
                  {t('profile.viewAll', 'View all')}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {badges.slice(0, 4).map((b) => {
                  const Icon = b.icon;
                  return (
                    <div
                      key={b.id}
                      className={`rounded-2xl border p-3 ${
                        b.unlocked ? rarityStyle(b.rarity) : 'border-slate-200 bg-slate-50 opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate text-xs font-bold">{b.name}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] opacity-80">{b.description}</p>
                    </div>
                  );
                })}
              </div>
            </GameCard>

            <GameCard className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                  <Target className="h-4 w-4 text-sky-500" />
                  {t('profile.myCourses', 'My Courses')}
                </h2>
                <Link to="/" className="text-xs font-bold text-sky-600 hover:underline">
                  {t('profile.openDashboard', 'Dashboard')}
                </Link>
              </div>
              {courses.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {t('profile.noCoursesYet', 'No courses loaded yet. Explore the catalog from the dashboard!')}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {courses.slice(0, 4).map((course) => (
                    <li key={course.id}>
                      <Link
                        to={`/courses/${course.id}`}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition hover:border-sky-300 hover:bg-sky-50/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900">{course.title}</p>
                          <p className="text-[11px] text-slate-500">{course.code}</p>
                        </div>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </GameCard>
          </div>
        </>
      ) : (
        /* Full Badges Showcase Tab */
        <GameCard className="p-6" data-testid="profile-badges-showcase">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t('profile.allBadgesTitle', 'Badges & Achievements')}
              </h2>
              <p className="text-xs text-slate-500">
                {t('profile.allBadgesSubtitle', 'Unlock badges by keeping your streak alive, completing courses, and winning exams.')}
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
              {badges.filter((b) => b.unlocked).length} / {badges.length}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((b) => {
              const Icon = b.icon;
              const pct = Math.round((b.progress / b.goal) * 100);
              return (
                <div
                  key={b.id}
                  className={`rounded-2xl border-2 p-4 transition ${
                    b.unlocked
                      ? rarityStyle(b.rarity)
                      : 'border-slate-200 bg-slate-50/80 text-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/80 shadow-sm">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold">{b.name}</p>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-75">
                          {b.rarity}
                        </span>
                      </div>
                    </div>
                    {b.unlocked ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0 opacity-50" />
                    )}
                  </div>

                  <p className="mt-3 text-xs opacity-85">{b.description}</p>

                  <div className="mt-3">
                    <div className="flex justify-between text-[10px] font-bold opacity-75">
                      <span>
                        {b.progress} / {b.goal}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/70">
                      <div
                        className="h-full rounded-full bg-current transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </GameCard>
      )}
    </main>
  );
}
