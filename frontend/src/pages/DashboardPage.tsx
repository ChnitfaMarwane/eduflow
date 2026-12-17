import { motion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  Gamepad2,
  GitBranch,
  KeyRound,
  Languages,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { ApiError } from '../services/apiClient';
import { curriculumApi } from '../services/curriculumApi';
import type { CourseSummary } from '../types/eduflow';

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameMode } = useThemeMode();

  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessCode, setAccessCode] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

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
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Banner */}
      <motion.section
        initial={isGameMode ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        className={
          isGameMode
            ? 'rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 via-indigo-950/80 to-slate-900 p-7 shadow-2xl shadow-indigo-950/40'
            : 'rounded-2xl border-2 border-slate-900 bg-slate-50 p-7'
        }
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span
                className={
                  isGameMode
                    ? 'rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-0.5 text-emerald-300'
                    : 'rounded border border-slate-900 bg-white px-2.5 py-0.5 text-slate-900'
                }
              >
                {user ? t(`roles.${user.role}`) : ''}
              </span>
              <span className={isGameMode ? 'text-slate-400' : 'text-slate-700'}>
                {t('dashboard.establishmentLabel')}: <strong>{user?.establishmentName}</strong>
              </span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {isGameMode
                ? t('dashboard.welcomeGame', { name: user?.fullName })
                : t('dashboard.welcomeAcademic', { name: user?.fullName })}
            </h1>
          </div>

          <Link
            to="/skill-tree"
            className={
              isGameMode
                ? 'inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-500 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110'
                : 'inline-flex items-center gap-2 rounded-lg border-2 border-slate-900 bg-slate-900 px-5 py-3 text-sm font-extrabold text-white hover:bg-slate-800'
            }
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            <span>{t('dashboard.openSkillTree')}</span>
          </Link>
        </div>

        {/* Mastery Progress Bar */}
        <div
          className={
            isGameMode
              ? 'mt-6 rounded-2xl border border-slate-800 bg-slate-950/70 p-4'
              : 'mt-6 rounded-xl border border-slate-900 bg-white p-4'
          }
        >
          <div className="mb-2 flex items-center justify-between text-xs font-bold">
            <span className={isGameMode ? 'text-indigo-300' : 'text-slate-900'}>
              {t('dashboard.campaignProgress')}
            </span>
            <span className="font-mono">
              {t('dashboard.coursesCompleted', {
                done: completedCount,
                total: publishedCourses.length,
              })}
            </span>
          </div>
          <div className={isGameMode ? 'h-2.5 w-full overflow-hidden rounded-full bg-slate-800' : 'h-3 w-full overflow-hidden rounded border border-slate-900 bg-slate-100'}>
            <div
              style={{ width: `${masteryPct}%` }}
              className={
                isGameMode
                  ? 'h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-500'
                  : 'h-full bg-slate-900 transition-all duration-300'
              }
            />
          </div>
        </div>
      </motion.section>

      {/* Access Code Bar */}
      <section className={isGameMode ? 'game-card p-5' : 'academic-card p-5'}>
        <form onSubmit={(e) => void handleRedeem(e)} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className={isGameMode ? 'h-4 w-4 text-amber-400' : 'h-4 w-4 text-slate-900'} />
            <span>{t('dashboard.redeemCodeTitle')}</span>
          </div>
          <input
            type="text"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder={t('dashboard.redeemCodePlaceholder')}
            className={
              isGameMode
                ? 'flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none'
                : 'flex-1 rounded-lg border-2 border-slate-900 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder-slate-500'
            }
          />
          <button
            type="submit"
            className={
              isGameMode
                ? 'rounded-xl bg-indigo-500 px-4 py-2 text-xs font-extrabold text-white hover:bg-indigo-400'
                : 'rounded-lg border-2 border-slate-900 bg-slate-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-slate-800'
            }
          >
            {t('dashboard.redeemCodeButton')}
          </button>
        </form>

        {feedback && (
          <p
            className={`mt-3 text-xs font-bold ${
              feedback.kind === 'ok'
                ? isGameMode
                  ? 'text-emerald-300'
                  : 'text-emerald-900'
                : isGameMode
                  ? 'text-rose-300'
                  : 'text-rose-900'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </section>

      {/* Courses Catalog Grid */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold tracking-tight">{t('dashboard.catalogTitle')}</h2>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={
                  isGameMode
                    ? 'h-56 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60'
                    : 'h-56 animate-pulse rounded-xl border-2 border-slate-300 bg-slate-100'
                }
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => {
              const unlocked = course.prerequisiteStatus.satisfied;
              const isCompleted =
                course.totalLessons > 0 && course.completedLessons >= course.totalLessons;

              return (
                <motion.article
                  key={course.id}
                  whileHover={isGameMode ? { y: -3 } : undefined}
                  className={isGameMode ? 'game-card flex flex-col justify-between p-5' : 'academic-card flex flex-col justify-between p-5'}
                >
                  <div className="space-y-3">
                    {/* Top Badges: Code, Course Language (Independent!), Game vs Academic */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold tracking-wider">
                        {course.code}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            isGameMode
                              ? 'inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-cyan-200'
                              : 'inline-flex items-center gap-1 rounded border border-slate-900 bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-900'
                          }
                        >
                          <Languages className="h-3 w-3" aria-hidden="true" />
                          {course.language.toUpperCase()}
                        </span>

                        <span
                          className={
                            course.gamificationConfig.enabled
                              ? isGameMode
                                ? 'inline-flex items-center gap-1 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-bold text-indigo-200'
                                : 'inline-flex items-center gap-1 rounded border border-slate-900 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-900'
                              : isGameMode
                                ? 'inline-flex items-center gap-1 rounded-full border border-slate-600 bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300'
                                : 'inline-flex items-center gap-1 rounded border border-slate-900 bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-900'
                          }
                        >
                          {course.gamificationConfig.enabled ? (
                            <>
                              <Gamepad2 className="h-3 w-3" aria-hidden="true" />
                              <span>{t('dashboard.gameEnabled')}</span>
                            </>
                          ) : (
                            <>
                              <BookOpen className="h-3 w-3" aria-hidden="true" />
                              <span>{t('dashboard.simpleAcademic')}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold leading-snug">{course.title}</h3>
                      {course.semesterTitle && (
                        <p className={isGameMode ? 'mt-0.5 text-xs text-slate-400' : 'mt-0.5 text-xs font-semibold text-slate-600'}>
                          {course.semesterTitle}
                        </p>
                      )}
                      {course.description && (
                        <p className={isGameMode ? 'mt-2 text-xs text-slate-300 line-clamp-2' : 'mt-2 text-xs text-slate-800 line-clamp-2'}>
                          {course.description}
                        </p>
                      )}
                    </div>

                    {/* Prerequisite Status Pill */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        {isCompleted ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            <span className={isGameMode ? 'text-emerald-300' : 'text-emerald-900'}>
                              {t('dashboard.completed')}
                            </span>
                          </>
                        ) : unlocked ? (
                          <>
                            <Unlock className="h-4 w-4 text-indigo-400" />
                            <span className={isGameMode ? 'text-indigo-300' : 'text-slate-900'}>
                              {t('dashboard.unlocked')}
                            </span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4 text-amber-400" />
                            <span className={isGameMode ? 'text-amber-300' : 'text-amber-900'}>
                              {t('dashboard.locked')}
                            </span>
                          </>
                        )}
                      </div>

                      {course.prerequisiteStatus.expression && (
                        <div
                          className={
                            isGameMode
                              ? 'rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 font-mono text-[11px] text-slate-300'
                              : 'rounded border border-slate-900 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-900'
                          }
                        >
                          {t('dashboard.prerequisiteRule')}: {course.prerequisiteStatus.expression}
                        </div>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
                        <span>
                          {t('dashboard.lessonsProgress', {
                            done: course.completedLessons,
                            total: course.totalLessons,
                            pct: course.progressPercentage,
                          })}
                        </span>
                        {course.maxCapacity && (
                          <span>
                            {t('dashboard.seatsLabel', {
                              active: course.activeEnrollments,
                              max: course.maxCapacity,
                            })}
                          </span>
                        )}
                      </div>
                      <div className={isGameMode ? 'h-1.5 w-full overflow-hidden rounded-full bg-slate-800' : 'h-2 w-full overflow-hidden rounded border border-slate-900 bg-slate-100'}>
                        <div
                          style={{ width: `${course.progressPercentage}%` }}
                          className={
                            isGameMode
                              ? 'h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400'
                              : 'h-full bg-slate-900'
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-slate-800/40">
                    <div className="flex items-center gap-2">
                      {course.myEnrollmentStatus && (
                        <span
                          className={
                            course.myEnrollmentStatus === 'WAITLISTED'
                              ? 'rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300'
                              : isGameMode
                                ? 'rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300'
                                : 'rounded border border-slate-900 bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-900'
                          }
                        >
                          {course.myEnrollmentStatus === 'WAITLISTED'
                            ? t('dashboard.waitlisted')
                            : course.myEnrollmentStatus === 'COMPLETED'
                              ? t('dashboard.completed')
                              : t('dashboard.enrolled')}
                        </span>
                      )}
                      {course.publicationStatus === 'DRAFT' && (
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                          {t('dashboard.statusDraft')}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {!course.myEnrollmentStatus && course.publicationStatus === 'PUBLISHED' && (
                        <button
                          type="button"
                          onClick={() => void handleEnroll(course.id)}
                          className={
                            isGameMode
                              ? 'rounded-xl border border-indigo-400/50 bg-indigo-500/20 px-3 py-1.5 text-xs font-bold text-indigo-200 hover:bg-indigo-500/40'
                              : 'rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100'
                          }
                        >
                          {t('dashboard.enrollButton')}
                        </button>
                      )}

                      {course.myEnrollmentStatus === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => void handleDrop(course.id)}
                          className={
                            isGameMode
                              ? 'rounded-xl border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:border-rose-400 hover:text-rose-300'
                              : 'rounded-lg border border-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100'
                          }
                        >
                          {t('dashboard.dropButton')}
                        </button>
                      )}

                      <Link
                        to={`/courses/${course.id}`}
                        className={
                          isGameMode
                            ? 'inline-flex items-center gap-1 rounded-xl bg-indigo-500 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-indigo-400'
                            : 'inline-flex items-center gap-1 rounded-lg border-2 border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-slate-800'
                        }
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('dashboard.openCourseButton')}</span>
                      </Link>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
