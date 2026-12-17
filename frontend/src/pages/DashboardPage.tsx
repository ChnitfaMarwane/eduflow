import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Compass,
  Crown,
  Gamepad2,
  GitBranch,
  KeyRound,
  Languages,
  Lock,
  Sparkles,
  Star,
  Swords,
  Unlock,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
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

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile } = useGamification();
  const { isGameSkin } = useThemeMode();

  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessCode, setAccessCode] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [showRecap, setShowRecap] = useState(false);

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
    try {
      await curriculumApi.enroll(courseId);
      await loadCourses();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof ApiError ? err.message : 'Enrollment error' });
    }
  };

  const handleDrop = async (courseId: string) => {
    setFeedback(null);
    try {
      await curriculumApi.dropEnrollment(courseId);
      await loadCourses();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof ApiError ? err.message : 'Drop error' });
    }
  };

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) return;
    setFeedback(null);
    try {
      await curriculumApi.redeemAccessCode(accessCode.trim());
      setAccessCode('');
      setFeedback({ kind: 'ok', text: t('dashboard.redeemSuccess') });
      await loadCourses();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof ApiError ? err.message : 'Invalid code' });
    }
  };

  const publishedCourses = courses.filter((c) => c.publicationStatus === 'PUBLISHED');
  const completedCount = publishedCourses.filter(
    (c) => c.totalLessons > 0 && c.completedLessons >= c.totalLessons
  ).length;
  const masteryPct =
    publishedCourses.length > 0 ? Math.round((completedCount / publishedCourses.length) * 100) : 0;

  return (
    <main className="mx-auto max-w-7xl space-y-7 px-4 py-7 sm:px-6 lg:px-8">
      {/* Hero Banner: Adventure Campaign Board (GAME) vs Clean Academic Overview (CLASSIC) */}
      <motion.section
        initial={isGameSkin ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        className={
          isGameSkin
            ? 'relative overflow-hidden rounded-3xl border-2 border-sky-300 bg-gradient-to-br from-[#0EA5E9] via-[#2563EB] to-[#4F46E5] p-7 text-white shadow-[0_6px_0_rgba(30,58,138,0.28)]'
            : 'rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm'
        }
      >
        {isGameSkin && (
          <svg
            aria-hidden="true"
            viewBox="0 0 800 180"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 right-0 h-32 w-2/3 opacity-20"
          >
            <path
              fill="#FFFFFF"
              d="M0,128 C120,60 220,160 360,96 C480,42 640,140 800,72 L800,180 L0,180 Z"
            />
          </svg>
        )}

        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span
                className={
                  isGameSkin
                    ? 'inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-400/25 px-3 py-0.5 text-amber-100'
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

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {isGameSkin
                ? canSeeDrafts
                  ? t('dashboard.welcomeGuild', { name: user?.fullName })
                  : t('dashboard.welcomeGame', { name: user?.fullName })
                : t('dashboard.welcomeAcademic', { name: user?.fullName })}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/skill-tree">
              <GameButton variant="reward" size="md">
                <GitBranch className="h-4 w-4" aria-hidden="true" />
                <span>{isGameSkin ? t('dashboard.openWorldMap') : t('dashboard.openSkillTree')}</span>
              </GameButton>
            </Link>
            <Link to="/exams">
              <GameButton variant={isGameSkin ? 'play' : 'ghost'} size="md">
                <Swords className="h-4 w-4" aria-hidden="true" />
                <span>{isGameSkin ? t('nav.arenaExams') : t('nav.exams')}</span>
              </GameButton>
            </Link>
          </div>
        </div>

        {/* Mastery Progress + Active Quests/League Strip (League strictly LEARNER only) */}
        <div
          className={
            isLearner
              ? 'relative z-10 mt-6 grid gap-4 md:grid-cols-3'
              : 'relative z-10 mt-6'
          }
        >
          <div
            className={
              isGameSkin
                ? `rounded-2xl border border-white/25 bg-slate-950/25 p-4 backdrop-blur ${isLearner ? 'md:col-span-2' : ''}`
                : `rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 ${isLearner ? 'md:col-span-2' : ''}`
            }
          >
            <div className="mb-2 flex items-center justify-between text-xs font-bold">
              <span>{t('dashboard.campaignProgress')}</span>
              <span className="font-mono">
                {t('dashboard.coursesCompleted', {
                  done: completedCount,
                  total: publishedCourses.length,
                })}
              </span>
            </div>
            <div
              className={
                isGameSkin
                  ? 'h-3 w-full overflow-hidden rounded-full border border-white/25 bg-sky-950/60'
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
                  ? 'flex items-center justify-between rounded-2xl border border-amber-300/50 bg-amber-400/20 p-4 backdrop-blur'
                  : 'flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4'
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

      {/* Real-Time Global League, 7-Day Rolling Daily Rewards + 1h Active Time Chest & General Daily Quests (LEARNER ONLY) */}
      {isLearner && <GameWidgetsPanel onOpenQuickRecap={() => setShowRecap(true)} />}

      {/* Live & Upcoming Virtual Classrooms */}
      <LiveClassesWidget />

      {/* Access Code Quest Bar */}
      <GameCard variant="quest" className="p-4 sm:p-5">
        <form onSubmit={(e) => void handleRedeem(e)} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <KeyRound className={isGameSkin ? 'h-4 w-4 text-amber-500' : 'h-4 w-4 text-[#0056D2]'} />
            <span>{t('dashboard.redeemCodeTitle')}</span>
          </div>
          <input
            type="text"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder={t('dashboard.redeemCodePlaceholder')}
            className="skin-input flex-1"
          />
          <GameButton type="submit" variant="nav" size="sm">
            {t('dashboard.redeemCodeButton')}
          </GameButton>
        </form>

        {feedback && (
          <p
            className={`mt-2.5 text-xs font-bold ${
              feedback.kind === 'ok' ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </GameCard>

      {/* Adventure Worlds / Course Catalog */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">
            {isGameSkin ? t('dashboard.adventureWorldsTitle') : t('dashboard.catalogTitle')}
          </h2>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 animate-pulse rounded-3xl bg-slate-200/70" />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course, idx) => {
              const unlocked = course.prerequisiteStatus.satisfied;
              const isCompleted =
                course.totalLessons > 0 && course.completedLessons >= course.totalLessons;
              const worldTheme = WORLD_THEMES[idx % WORLD_THEMES.length];
              const starsEarned = Math.min(3, Math.round((course.progressPercentage / 100) * 3));

              return (
                <motion.div
                  key={course.id}
                  whileHover={isGameSkin ? { y: -4 } : undefined}
                  transition={{ duration: 0.16 }}
                >
                  <GameCard className="flex h-full flex-col justify-between overflow-hidden">
                    <div>
                      {/* Illustrated Adventure World Banner (GAME) vs Clean Accent Top Bar (CLASSIC) */}
                      {isGameSkin ? (
                        <div
                          className={`relative h-24 overflow-hidden bg-gradient-to-br ${worldTheme.bg} p-4 text-white`}
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 320 96"
                            preserveAspectRatio="none"
                            className="pointer-events-none absolute bottom-0 left-0 h-14 w-full opacity-35"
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
                            <div className="flex items-center gap-0.5 rounded-full bg-slate-950/30 px-2 py-1">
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

                          <div className="relative z-10 mt-3 flex items-center justify-between text-[11px] font-bold">
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/25 px-2 py-0.5 uppercase">
                              <Languages className="h-3 w-3" />
                              {course.language}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/25 px-2 py-0.5">
                              {unlocked ? (
                                <Unlock className="h-3 w-3 text-emerald-300" />
                              ) : (
                                <Lock className="h-3 w-3 text-amber-300" />
                              )}
                              {isCompleted
                                ? t('dashboard.completed')
                                : unlocked
                                  ? t('dashboard.unlocked')
                                  : t('dashboard.locked')}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
                          <span className="font-mono text-xs font-semibold text-[#0056D2]">
                            {course.code}
                          </span>
                          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
                            <span className="uppercase">{course.language}</span>
                            <span>•</span>
                            <span className={unlocked ? 'text-emerald-700' : 'text-amber-700'}>
                              {unlocked ? t('dashboard.unlocked') : t('dashboard.locked')}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Card Body */}
                      <div className="space-y-3 p-5">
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
                          {course.publicationStatus === 'DRAFT' && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {t('dashboard.statusDraft')}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-base font-bold leading-snug text-slate-900">
                            {course.title}
                          </h3>
                          {course.description && (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                              {course.description}
                            </p>
                          )}
                        </div>

                        {course.prerequisiteStatus.expression && (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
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
                            {isLearner && isGameSkin && (
                              <span className="inline-flex items-center gap-0.5 text-amber-600">
                                <Sparkles className="h-3 w-3" />
                                +150 XP
                              </span>
                            )}
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              style={{ width: `${course.progressPercentage}%` }}
                              className={
                                isGameSkin
                                  ? 'h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-500'
                                  : 'h-full rounded-full bg-[#0056D2]'
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3.5">
                      {course.myEnrollmentStatus === 'ACTIVE' ||
                      course.myEnrollmentStatus === 'COMPLETED' ? (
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
                            onClick={() => void handleDrop(course.id)}
                          >
                            {t('dashboard.dropButton')}
                          </GameButton>
                        </>
                      ) : (
                        <GameButton
                          type="button"
                          variant={unlocked ? 'nav' : 'ghost'}
                          size="sm"
                          disabled={!unlocked}
                          onClick={() => void handleEnroll(course.id)}
                          className="w-full"
                        >
                          {unlocked ? t('dashboard.enrollButton') : t('dashboard.locked')}
                        </GameButton>
                      )}
                    </div>
                  </GameCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
      {showRecap && isLearner && <QuickRecapModal onClose={() => setShowRecap(false)} />}
    </main>
  );
}
