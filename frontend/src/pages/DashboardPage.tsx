import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Crown,
  FileEdit,
  Flame,
  Gamepad2,
  GitBranch,
  Globe,
  KeyRound,
  Languages,
  Layers,
  Lock,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Unlock,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GameWidgetsPanel } from '../components/game/GameWidgetsPanel';
import { QuickRecapModal } from '../components/game/QuickRecapModal';
import { LiveClassesWidget } from '../features/classroom';
import { GameButton } from '../components/ui/GameButton';
import { GameCard } from '../components/ui/GameCard';
import { useAuth } from '../context/AuthContext';
import { useGamification } from '../context/GamificationContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { ApiError } from '../services/apiClient';
import { curriculumApi } from '../services/curriculumApi';
import type { CourseSummary } from '../types/eduflow';

const WORLD_THEMES = [
  { bg: 'from-sky-400 via-blue-500 to-indigo-600', hill: '#93C5FD', badge: 'text-sky-900 bg-sky-100' },
  { bg: 'from-emerald-400 via-teal-500 to-cyan-600', hill: '#6EE7B7', badge: 'text-emerald-900 bg-emerald-100' },
  { bg: 'from-amber-400 via-orange-500 to-rose-500', hill: '#FDE68A', badge: 'text-amber-900 bg-amber-100' },
  { bg: 'from-violet-400 via-purple-500 to-indigo-600', hill: '#DDD6FE', badge: 'text-violet-900 bg-violet-100' },
];

type LearnerTab = 'in_progress' | 'completed' | 'explore';
type StaffTab = 'published' | 'drafts' | 'all';

interface TabDescriptor<T extends string> {
  id: T;
  label: string;
  count: number;
  icon: LucideIcon;
  testId: string;
}

function isCourseCompleted(course: CourseSummary): boolean {
  return course.totalLessons > 0 && course.completedLessons >= course.totalLessons;
}

function isCourseEnrolled(course: CourseSummary): boolean {
  return course.myEnrollmentStatus === 'ACTIVE' || course.myEnrollmentStatus === 'COMPLETED';
}

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile } = useGamification();
  const { isGameSkin } = useThemeMode();

  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyCourseId, setBusyCourseId] = useState<string | null>(null);
  const [accessCode, setAccessCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [redeemFeedback, setRedeemFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [showRecap, setShowRecap] = useState(false);
  const [learnerTab, setLearnerTab] = useState<LearnerTab>('in_progress');
  const [staffTab, setStaffTab] = useState<StaffTab>('published');

  const isLearner = user?.role === 'LEARNER';
  const canSeeDrafts =
    user?.role === 'INSTRUCTOR' || user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';

  const loadCourses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await curriculumApi.listCourses(canSeeDrafts);
      setCourses(data);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to load courses',
      });
    } finally {
      setLoading(false);
    }
  }, [canSeeDrafts]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const handleEnroll = async (courseId: string) => {
    setFeedback(null);
    setBusyCourseId(courseId);
    try {
      await curriculumApi.enroll(courseId);
      await loadCourses();
      if (isLearner) {
        setFeedback({
          kind: 'ok',
          text: t('dashboard.enrolledSuccess', 'Enrolled! Moved to your In Progress tab.'),
        });
      }
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof ApiError ? err.message : 'Enrollment error' });
    } finally {
      setBusyCourseId(null);
    }
  };

  const handleDrop = async (courseId: string) => {
    setFeedback(null);
    setBusyCourseId(courseId);
    try {
      await curriculumApi.dropEnrollment(courseId);
      await loadCourses();
      if (isLearner) {
        setFeedback({
          kind: 'ok',
          text: t('dashboard.droppedSuccess', 'Course dropped and moved back to Explore Catalog.'),
        });
      }
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof ApiError ? err.message : 'Drop error' });
    } finally {
      setBusyCourseId(null);
    }
  };

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) return;
    setFeedback(null);
    setRedeemFeedback(null);
    setRedeeming(true);
    try {
      await curriculumApi.redeemAccessCode(accessCode.trim());
      setAccessCode('');
      const okMsg = { kind: 'ok' as const, text: t('dashboard.redeemSuccess') };
      setFeedback(okMsg);
      setRedeemFeedback(okMsg);
      await loadCourses();
      if (isLearner) {
        setLearnerTab('in_progress');
      }
    } catch (err) {
      setRedeemFeedback({
        kind: 'err',
        text: err instanceof ApiError ? err.message : 'Invalid code',
      });
    } finally {
      setRedeeming(false);
    }
  };

  const publishedCourses = useMemo(
    () => courses.filter((c) => c.publicationStatus === 'PUBLISHED'),
    [courses]
  );
  const draftCourses = useMemo(
    () => courses.filter((c) => c.publicationStatus === 'DRAFT'),
    [courses]
  );

  // Mutually exclusive learner buckets
  const inProgressCourses = useMemo(
    () => courses.filter((c) => isCourseEnrolled(c) && !isCourseCompleted(c)),
    [courses]
  );
  const completedCourses = useMemo(
    () => courses.filter((c) => isCourseCompleted(c)),
    [courses]
  );
  const exploreCourses = useMemo(
    () => courses.filter((c) => !isCourseEnrolled(c) && !isCourseCompleted(c)),
    [courses]
  );

  const completedCount = useMemo(
    () => publishedCourses.filter((c) => isCourseCompleted(c)).length,
    [publishedCourses]
  );
  const masteryPct =
    publishedCourses.length > 0 ? Math.round((completedCount / publishedCourses.length) * 100) : 0;

  const learnerTabs: TabDescriptor<LearnerTab>[] = useMemo(
    () => [
      {
        id: 'in_progress',
        label: t('dashboard.tabInProgress', 'In Progress'),
        count: inProgressCourses.length,
        icon: Flame,
        testId: 'dashboard-tab-in-progress',
      },
      {
        id: 'completed',
        label: t('dashboard.tabCompleted', 'Completed'),
        count: completedCourses.length,
        icon: CheckCircle2,
        testId: 'dashboard-tab-completed',
      },
      {
        id: 'explore',
        label: t('dashboard.tabExplore', 'Explore Catalog'),
        count: exploreCourses.length,
        icon: Compass,
        testId: 'dashboard-tab-explore',
      },
    ],
    [t, inProgressCourses.length, completedCourses.length, exploreCourses.length]
  );

  const staffTabs: TabDescriptor<StaffTab>[] = useMemo(
    () => [
      {
        id: 'published',
        label: t('dashboard.tabPublished', 'Published'),
        count: publishedCourses.length,
        icon: Globe,
        testId: 'dashboard-tab-published',
      },
      {
        id: 'drafts',
        label: t('dashboard.tabDrafts', 'Drafts'),
        count: draftCourses.length,
        icon: FileEdit,
        testId: 'dashboard-tab-drafts',
      },
      {
        id: 'all',
        label: t('dashboard.tabAllCourses', 'All Courses'),
        count: courses.length,
        icon: Layers,
        testId: 'dashboard-tab-all',
      },
    ],
    [t, publishedCourses.length, draftCourses.length, courses.length]
  );

  const visibleCourses = useMemo(() => {
    if (isLearner) {
      if (learnerTab === 'in_progress') return inProgressCourses;
      if (learnerTab === 'completed') return completedCourses;
      return exploreCourses;
    }
    if (canSeeDrafts) {
      if (staffTab === 'published') return publishedCourses;
      if (staffTab === 'drafts') return draftCourses;
      return courses;
    }
    return publishedCourses;
  }, [
    isLearner,
    canSeeDrafts,
    learnerTab,
    staffTab,
    inProgressCourses,
    completedCourses,
    exploreCourses,
    publishedCourses,
    draftCourses,
    courses,
  ]);

  const activeTabKey = isLearner ? `learner-${learnerTab}` : canSeeDrafts ? `staff-${staffTab}` : 'default-all';

  const renderEmptyState = () => {
    if (isLearner && learnerTab === 'in_progress') {
      return (
        <GameCard
          variant={isGameSkin ? 'parchment' : 'default'}
          className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center"
          data-testid="empty-in-progress"
        >
          <div className="flex items-start gap-3.5">
            <div
              className={
                isGameSkin
                  ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-600'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0056D2]'
              }
            >
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {t('dashboard.emptyInProgressTitle', 'No courses in progress right now')}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {t(
                  'dashboard.emptyInProgressDesc',
                  'Pick a course from the catalog to start learning and track your progress here.'
                )}
              </p>
            </div>
          </div>
          <GameButton
            type="button"
            variant="nav"
            size="sm"
            onClick={() => setLearnerTab('explore')}
            data-testid="empty-switch-to-explore"
            className="shrink-0"
          >
            <span>{t('dashboard.browseCatalogCta', 'Explore Catalog')}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </GameButton>
        </GameCard>
      );
    }

    if (isLearner && learnerTab === 'completed') {
      return (
        <GameCard className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div
              className={
                isGameSkin
                  ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-600'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600'
              }
            >
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {t('dashboard.emptyCompletedTitle', 'No completed courses yet')}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {t(
                  'dashboard.emptyCompletedDesc',
                  'Finish all lessons in an enrolled course to earn mastery and unlock your certificate.'
                )}
              </p>
            </div>
          </div>
          <GameButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setLearnerTab(inProgressCourses.length > 0 ? 'in_progress' : 'explore')}
            className="shrink-0"
          >
            {inProgressCourses.length > 0
              ? t('dashboard.backToInProgressCta', 'View In Progress')
              : t('dashboard.browseCatalogCta', 'Explore Catalog')}
          </GameButton>
        </GameCard>
      );
    }

    if (isLearner && learnerTab === 'explore') {
      return (
        <GameCard className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div
              className={
                isGameSkin
                  ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700'
              }
            >
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {t('dashboard.emptyExploreTitle', "You're enrolled in all available courses!")}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                {t(
                  'dashboard.emptyExploreDesc',
                  'Focus on your active courses or redeem an access code for a new cohort.'
                )}
              </p>
            </div>
          </div>
          <GameButton
            type="button"
            variant="play"
            size="sm"
            onClick={() => setLearnerTab('in_progress')}
            className="shrink-0"
          >
            {t('dashboard.backToInProgressCta', 'View In Progress')}
          </GameButton>
        </GameCard>
      );
    }

    // Staff / default empty state
    return (
      <GameCard className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div
            className={
              isGameSkin
                ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600'
                : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0056D2]'
            }
          >
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {staffTab === 'drafts'
                ? t('dashboard.emptyDraftsTitle', 'No draft courses')
                : t('dashboard.emptyPublishedTitle', 'No published courses yet')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                'dashboard.emptyStaffDesc',
                'Launch the Course Studio or drop a syllabus file in Magic Drop to create a full course.'
              )}
            </p>
          </div>
        </div>
        {canSeeDrafts && (
          <Link to="/manage" className="shrink-0">
            <GameButton variant={isGameSkin ? 'guild' : 'nav'} size="sm">
              <Wand2 className="h-3.5 w-3.5" />
              <span>{t('dashboard.openCourseStudio', 'Course Studio / Magic Drop')}</span>
            </GameButton>
          </Link>
        )}
      </GameCard>
    );
  };

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
      {/* Compact, Scannable Hero Banner */}
      <motion.section
        initial={isGameSkin ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={
          isGameSkin
            ? 'relative overflow-hidden rounded-3xl border-2 border-sky-300 bg-gradient-to-br from-[#0EA5E9] via-[#2563EB] to-[#4F46E5] p-5 text-white shadow-[0_5px_0_rgba(30,58,138,0.26)] sm:p-6'
            : 'rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5'
        }
      >
        {isGameSkin && (
          <svg
            aria-hidden="true"
            viewBox="0 0 800 180"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 right-0 h-28 w-2/3 opacity-20"
          >
            <path
              fill="#FFFFFF"
              d="M0,128 C120,60 220,160 360,96 C480,42 640,140 800,72 L800,180 L0,180 Z"
            />
          </svg>
        )}

        <div className="relative z-10 flex flex-col justify-between gap-3.5 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span
                className={
                  isGameSkin
                    ? 'inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-400/25 px-2.5 py-0.5 text-amber-100'
                    : 'inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#EFF6FF] px-2.5 py-0.5 text-[#0056D2]'
                }
              >
                {canSeeDrafts ? <Crown className="h-3.5 w-3.5" /> : <Compass className="h-3.5 w-3.5" />}
                {user ? t(`roles.${user.role}`) : ''}
              </span>
              <span className={isGameSkin ? 'text-sky-100' : 'text-slate-500'}>
                {t('dashboard.establishmentLabel')}: <strong>{user?.establishmentName}</strong>
              </span>
            </div>

            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {isGameSkin
                ? canSeeDrafts
                  ? t('dashboard.welcomeGuild', { name: user?.fullName })
                  : t('dashboard.welcomeGame', { name: user?.fullName })
                : t('dashboard.welcomeAcademic', { name: user?.fullName })}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to="/skill-tree">
              <GameButton variant="reward" size="sm">
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isGameSkin ? t('dashboard.openWorldMap') : t('dashboard.openSkillTree')}</span>
              </GameButton>
            </Link>
            <Link to="/exams">
              <GameButton variant={isGameSkin ? 'play' : 'ghost'} size="sm">
                <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isGameSkin ? t('nav.arenaExams') : t('nav.exams')}</span>
              </GameButton>
            </Link>
          </div>
        </div>

        {/* Compact Mastery Progress + League Strip (League strictly LEARNER only) */}
        <div
          className={
            isLearner
              ? 'relative z-10 mt-4 grid gap-3 md:grid-cols-3'
              : 'relative z-10 mt-4'
          }
        >
          <div
            className={
              isGameSkin
                ? `rounded-2xl border border-white/25 bg-slate-950/25 px-4 py-3 backdrop-blur ${isLearner ? 'md:col-span-2' : ''}`
                : `rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 ${isLearner ? 'md:col-span-2' : ''}`
            }
          >
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span>{t('dashboard.campaignProgress')}</span>
              <span className="font-mono">
                {t('dashboard.coursesCompleted', {
                  done: completedCount,
                  total: publishedCourses.length,
                })}{' '}
                · {masteryPct}%
              </span>
            </div>
            <div
              className={
                isGameSkin
                  ? 'h-2.5 w-full overflow-hidden rounded-full border border-white/25 bg-sky-950/60'
                  : 'h-2 w-full overflow-hidden rounded-full bg-slate-200'
              }
            >
              <div
                style={{ width: `${masteryPct}%` }}
                className={
                  isGameSkin
                    ? 'h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 transition-all duration-500'
                    : 'h-full rounded-full bg-[#0056D2] transition-all duration-300'
                }
              />
            </div>
          </div>

          {isLearner && (
            <div
              className={
                isGameSkin
                  ? 'flex items-center justify-between rounded-2xl border border-amber-300/50 bg-amber-400/20 px-4 py-3 backdrop-blur'
                  : 'flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3'
              }
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Award className={isGameSkin ? 'h-4 w-4 text-amber-300' : 'h-4 w-4 text-amber-600'} />
                  <span>{t('hud.leagueTitle')}</span>
                </div>
                <p className={isGameSkin ? 'mt-0.5 text-xs text-amber-100' : 'mt-0.5 text-xs text-slate-600'}>
                  {t(`ranks.${profile?.rankTier ?? 'BRONZE'}`)} · {(profile?.xp ?? 0).toLocaleString()} XP
                </p>
              </div>
              <span
                className={
                  isGameSkin
                    ? 'rounded-xl bg-amber-300 px-2.5 py-1 font-display text-xs font-bold text-amber-950'
                    : 'rounded-md bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#0056D2]'
                }
              >
                #{profile?.leaderboardRank ?? 1}
              </span>
            </div>
          )}
        </div>
      </motion.section>

      {/* Focused Tabbed Course Workspace */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">
              {isGameSkin ? t('dashboard.adventureWorldsTitle') : t('dashboard.catalogTitle')}
            </h2>

            {/* Animated Pill Tabs */}
            {isLearner && (
              <div
                role="tablist"
                aria-label={t('dashboard.catalogTitle')}
                className={
                  isGameSkin
                    ? 'inline-flex flex-wrap items-center gap-1 rounded-2xl border-2 border-sky-200/80 bg-sky-50/90 p-1'
                    : 'inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-slate-100/80 p-1'
                }
              >
                {learnerTabs.map((tab) => {
                  const active = learnerTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={tab.testId}
                      onClick={() => setLearnerTab(tab.id)}
                      className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors ${
                        isGameSkin ? 'rounded-xl' : 'rounded-lg'
                      } ${
                        active
                          ? isGameSkin
                            ? 'text-white'
                            : 'text-[#0056D2]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="dashboard-course-tab-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className={
                            isGameSkin
                              ? 'absolute inset-0 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 shadow-sm'
                              : 'absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-slate-200/80'
                          }
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                      <span className="relative z-10">{tab.label}</span>
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums ${
                          active
                            ? isGameSkin
                              ? 'bg-white/25 text-white'
                              : 'bg-[#EFF6FF] text-[#0056D2]'
                            : isGameSkin
                              ? 'bg-white/90 text-slate-700'
                              : 'bg-slate-200/80 text-slate-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {canSeeDrafts && (
              <div
                role="tablist"
                aria-label={t('dashboard.catalogTitle')}
                className={
                  isGameSkin
                    ? 'inline-flex flex-wrap items-center gap-1 rounded-2xl border-2 border-indigo-200/80 bg-indigo-50/80 p-1'
                    : 'inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] bg-slate-100/80 p-1'
                }
              >
                {staffTabs.map((tab) => {
                  const active = staffTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={tab.testId}
                      onClick={() => setStaffTab(tab.id)}
                      className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors ${
                        isGameSkin ? 'rounded-xl' : 'rounded-lg'
                      } ${
                        active
                          ? isGameSkin
                            ? 'text-white'
                            : 'text-[#0056D2]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="dashboard-course-tab-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className={
                            isGameSkin
                              ? 'absolute inset-0 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 shadow-sm'
                              : 'absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-slate-200/80'
                          }
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                      <span className="relative z-10">{tab.label}</span>
                      <span
                        className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums ${
                          active
                            ? isGameSkin
                              ? 'bg-white/25 text-white'
                              : 'bg-[#EFF6FF] text-[#0056D2]'
                            : isGameSkin
                              ? 'bg-white/90 text-slate-700'
                              : 'bg-slate-200/80 text-slate-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {canSeeDrafts && (
            <Link to="/manage" className="self-start lg:self-auto">
              <GameButton variant={isGameSkin ? 'guild' : 'nav'} size="sm" data-testid="studio-shortcut-btn">
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('dashboard.openCourseStudio', 'Course Studio / Magic Drop')}</span>
              </GameButton>
            </Link>
          )}
        </div>

        {/* Inline Feedback Toast */}
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-bold ${
                feedback.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="ml-3 opacity-70 hover:opacity-100"
                aria-label="Dismiss"
              >
                ×
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Course Grid / Empty State */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`h-56 animate-pulse bg-slate-200/70 ${isGameSkin ? 'rounded-3xl' : 'rounded-xl'}`}
              />
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTabKey}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {visibleCourses.length === 0 ? (
                renderEmptyState()
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {visibleCourses.map((course, idx) => {
                    const unlocked = course.prerequisiteStatus.satisfied;
                    const completed = isCourseCompleted(course);
                    const enrolled = isCourseEnrolled(course);
                    const isBusy = busyCourseId === course.id;
                    const worldTheme = WORLD_THEMES[idx % WORLD_THEMES.length];
                    const starsEarned = Math.min(3, Math.round((course.progressPercentage / 100) * 3));

                    return (
                      <motion.div
                        key={course.id}
                        whileHover={isGameSkin ? { y: -4 } : undefined}
                        transition={{ duration: 0.16 }}
                        className="h-full"
                      >
                        <GameCard
                          className={`flex h-full flex-col justify-between overflow-hidden ${
                            isGameSkin
                              ? ''
                              : 'transition-colors duration-150 hover:border-[#0056D2]/45 hover:shadow-md'
                          }`}
                        >
                          <div>
                            {/* Illustrated Adventure World Banner (GAME) vs Clean Accent Top Bar (CLASSIC) */}
                            {isGameSkin ? (
                              <div
                                className={`relative h-20 overflow-hidden bg-gradient-to-br ${worldTheme.bg} p-3.5 text-white`}
                              >
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 320 96"
                                  preserveAspectRatio="none"
                                  className="pointer-events-none absolute bottom-0 left-0 h-12 w-full opacity-35"
                                >
                                  <path
                                    fill={worldTheme.hill}
                                    d="M0,64 C60,24 120,84 190,42 C245,10 290,56 320,38 L320,96 L0,96 Z"
                                  />
                                </svg>

                                <div className="relative z-10 flex items-center justify-between">
                                  <span className="rounded-xl bg-white/95 px-2.5 py-0.5 font-mono text-xs font-extrabold text-slate-900 shadow-sm">
                                    {course.code}
                                  </span>

                                  {/* 3-Star Completion Meter */}
                                  <div className="flex items-center gap-0.5 rounded-full bg-slate-950/30 px-2 py-0.5">
                                    {[1, 2, 3].map((starNum) => (
                                      <Star
                                        key={starNum}
                                        className={`h-3.5 w-3.5 ${
                                          starNum <= starsEarned
                                            ? 'fill-amber-300 text-amber-300'
                                            : 'text-white/40'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </div>

                                <div className="relative z-10 mt-2 flex items-center justify-between text-[11px] font-bold">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/25 px-2 py-0.5 uppercase">
                                    <Languages className="h-3 w-3" />
                                    {course.language}
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/25 px-2 py-0.5">
                                    {completed ? (
                                      <Trophy className="h-3 w-3 text-amber-300" />
                                    ) : unlocked ? (
                                      <Unlock className="h-3 w-3 text-emerald-300" />
                                    ) : (
                                      <Lock className="h-3 w-3 text-amber-300" />
                                    )}
                                    {completed
                                      ? t('dashboard.completed')
                                      : unlocked
                                        ? t('dashboard.unlocked')
                                        : t('dashboard.locked')}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
                                <span className="font-mono text-xs font-semibold text-[#0056D2]">
                                  {course.code}
                                </span>
                                <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                                  <span className="uppercase">{course.language}</span>
                                  <span>•</span>
                                  <span
                                    className={
                                      completed
                                        ? 'font-semibold text-emerald-700'
                                        : unlocked
                                          ? 'text-emerald-700'
                                          : 'text-amber-700'
                                    }
                                  >
                                    {completed
                                      ? t('dashboard.completed')
                                      : unlocked
                                        ? t('dashboard.unlocked')
                                        : t('dashboard.locked')}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Card Body */}
                            <div className="space-y-2.5 p-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={
                                    course.gamificationConfig.enabled
                                      ? 'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700'
                                      : 'inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600'
                                  }
                                >
                                  {course.gamificationConfig.enabled ? (
                                    <Gamepad2 className="h-3 w-3" />
                                  ) : (
                                    <BookOpen className="h-3 w-3" />
                                  )}
                                  {course.gamificationConfig.enabled
                                    ? t('dashboard.gameEnabled')
                                    : t('dashboard.simpleAcademic')}
                                </span>

                                {completed && (
                                  <span
                                    className={
                                      isGameSkin
                                        ? 'inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800'
                                        : 'inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700'
                                    }
                                    data-testid="course-mastery-badge"
                                  >
                                    <Award className="h-3 w-3" />
                                    {t('dashboard.masteredBadge', 'Mastered')}
                                  </span>
                                )}

                                {course.myEnrollmentStatus === 'WAITLISTED' && (
                                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                    {t('dashboard.waitlisted')}
                                  </span>
                                )}

                                {course.publicationStatus === 'DRAFT' && (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    {t('dashboard.statusDraft')}
                                  </span>
                                )}
                              </div>

                              <div>
                                <h3 className="text-[15px] font-bold leading-snug text-slate-900">
                                  {course.title}
                                </h3>
                                {course.description && (
                                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                                    {course.description}
                                  </p>
                                )}
                              </div>

                              {course.prerequisiteStatus.expression && (
                                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
                                  <span className="font-bold">{t('dashboard.prerequisiteRule')}: </span>
                                  <span className="font-mono">{course.prerequisiteStatus.expression}</span>
                                </div>
                              )}

                              {/* Progress bar */}
                              <div>
                                <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-600">
                                  <span>
                                    {t('dashboard.lessonsProgress', {
                                      done: course.completedLessons,
                                      total: course.totalLessons,
                                      pct: course.progressPercentage,
                                    })}
                                  </span>
                                  {isLearner && isGameSkin && !completed && (
                                    <span className="inline-flex items-center gap-0.5 text-amber-600">
                                      <Sparkles className="h-3 w-3" />
                                      +150 XP
                                    </span>
                                  )}
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    style={{ width: `${course.progressPercentage}%` }}
                                    className={
                                      completed
                                        ? 'h-full rounded-full bg-emerald-500 transition-all duration-300'
                                        : isGameSkin
                                          ? 'h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-500 transition-all duration-300'
                                          : 'h-full rounded-full bg-[#0056D2] transition-all duration-300'
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Footer Actions */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
                            {isLearner && completed ? (
                              <>
                                <Link to="/certificates" className="flex-1">
                                  <GameButton
                                    variant={isGameSkin ? 'reward' : 'play'}
                                    size="sm"
                                    className="w-full"
                                    data-testid="view-certificate-btn"
                                  >
                                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{t('dashboard.viewCertificateButton', 'View Certificate')}</span>
                                  </GameButton>
                                </Link>
                                <Link to={`/courses/${course.id}`}>
                                  <GameButton variant="ghost" size="sm">
                                    {t('dashboard.reviewCourseButton', 'Review')}
                                  </GameButton>
                                </Link>
                              </>
                            ) : enrolled ? (
                              <>
                                <Link to={`/courses/${course.id}`} className="flex-1">
                                  <GameButton variant="play" size="sm" className="w-full">
                                    {isGameSkin
                                      ? t('dashboard.enterWorldButton')
                                      : t('dashboard.openCourseButton')}
                                  </GameButton>
                                </Link>
                                <GameButton
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => void handleDrop(course.id)}
                                >
                                  {t('dashboard.dropButton')}
                                </GameButton>
                              </>
                            ) : canSeeDrafts && course.publicationStatus === 'DRAFT' ? (
                              <>
                                <Link to="/manage" className="flex-1">
                                  <GameButton
                                    variant={isGameSkin ? 'guild' : 'nav'}
                                    size="sm"
                                    className="w-full"
                                  >
                                    <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{t('dashboard.manageInStudio', 'Edit in Studio')}</span>
                                  </GameButton>
                                </Link>
                                <Link to={`/courses/${course.id}`}>
                                  <GameButton variant="ghost" size="sm">
                                    {t('dashboard.previewCourse', 'Preview')}
                                  </GameButton>
                                </Link>
                              </>
                            ) : (
                              <>
                                <GameButton
                                  type="button"
                                  variant={unlocked ? 'nav' : 'ghost'}
                                  size="sm"
                                  disabled={!unlocked || isBusy}
                                  onClick={() => void handleEnroll(course.id)}
                                  className="flex-1"
                                >
                                  {unlocked ? t('dashboard.enrollButton') : t('dashboard.locked')}
                                </GameButton>
                                {canSeeDrafts && (
                                  <Link to={`/courses/${course.id}`}>
                                    <GameButton variant="ghost" size="sm">
                                      {t('dashboard.previewCourse', 'Preview')}
                                    </GameButton>
                                  </Link>
                                )}
                              </>
                            )}
                          </div>
                        </GameCard>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </section>

      {/* Compact Access Code Bar */}
      <GameCard variant="quest" className="px-4 py-3">
        <form
          onSubmit={(e) => void handleRedeem(e)}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <div className="flex shrink-0 items-center gap-2 text-xs font-bold text-slate-800 sm:text-sm">
            <KeyRound className={isGameSkin ? 'h-4 w-4 text-amber-500' : 'h-4 w-4 text-[#0056D2]'} />
            <span>{t('dashboard.redeemCodeTitle')}</span>
          </div>
          <input
            type="text"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder={t('dashboard.redeemCodePlaceholder')}
            className="skin-input flex-1 py-1.5 text-sm"
          />
          <GameButton type="submit" variant="nav" size="sm" disabled={redeeming || !accessCode.trim()}>
            {t('dashboard.redeemCodeButton')}
          </GameButton>
        </form>
        {redeemFeedback && (
          <p
            className={`mt-2 text-xs font-bold ${
              redeemFeedback.kind === 'ok' ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {redeemFeedback.text}
          </p>
        )}
      </GameCard>

      {/* Real-Time Global League, 7-Day Rolling Daily Rewards + 1h Active Time Chest & Daily Quests (LEARNER ONLY) */}
      {isLearner && <GameWidgetsPanel onOpenQuickRecap={() => setShowRecap(true)} />}

      {/* Live & Upcoming Virtual Classrooms */}
      <LiveClassesWidget />

      {showRecap && isLearner && <QuickRecapModal onClose={() => setShowRecap(false)} />}
    </main>
  );
}
