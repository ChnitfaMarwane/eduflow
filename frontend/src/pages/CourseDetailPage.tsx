import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  GitBranch,
  Languages,
  Lightbulb,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useThemeMode } from '../context/ThemeModeContext';
import { curriculumApi } from '../services/curriculumApi';
import type { CourseDetail, LessonDetail } from '../types/eduflow';
import { formatLocalizedGrade } from '../utils/formatters';

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { t, i18n } = useTranslation();
  const { isGameMode } = useThemeMode();

  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const data = await curriculumApi.getCourseDetail(courseId);
      setDetail(data);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleSaveVideoResume = async (lesson: LessonDetail) => {
    const nextPos = Math.min(
      lesson.videoDurationSeconds > 0 ? lesson.videoDurationSeconds : 600,
      lesson.progress.videoResumePositionSeconds + 30
    );
    await curriculumApi.updateLessonProgress(lesson.id, {
      status: lesson.progress.status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS',
      deltaActiveSeconds: 30,
      videoResumePositionSeconds: nextPos,
      scorePercentage: lesson.progress.scorePercentage,
    });
    setToast(t('courseDetail.progressSavedToast'));
    await loadDetail();
  };

  const handleCompleteLesson = async (lesson: LessonDetail) => {
    await curriculumApi.updateLessonProgress(lesson.id, {
      status: 'COMPLETED',
      deltaActiveSeconds: 180,
      videoResumePositionSeconds: lesson.videoDurationSeconds,
      scorePercentage: 85,
    });
    setToast(t('courseDetail.progressSavedToast'));
    await loadDetail();
  };

  if (loading || !detail) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="h-48 animate-pulse rounded-2xl bg-slate-800/40" />
      </main>
    );
  }

  const { course, modules } = detail;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t('courseDetail.backToDashboard')}</span>
        </Link>
        <Link
          to="/skill-tree"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-400 hover:underline"
        >
          <GitBranch className="h-4 w-4" />
          <span>{t('courseDetail.backToSkillTree')}</span>
        </Link>
      </div>

      {/* Course Banner */}
      <section className={isGameMode ? 'game-card p-6' : 'academic-card p-6'}>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="font-mono text-indigo-400">{course.code}</span>
          <span className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] uppercase text-cyan-300">
            <Languages className="h-3 w-3" />
            {t('dashboard.courseLanguage', { lang: course.language.toUpperCase() })}
          </span>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-200">
            {course.gamificationConfig.enabled
              ? t('dashboard.gameEnabled')
              : t('dashboard.simpleAcademic')}
          </span>
        </div>

        <h1 className="mt-2 text-2xl font-black">{course.title}</h1>
        {course.description && (
          <p className={isGameMode ? 'mt-2 text-sm text-slate-300' : 'mt-2 text-sm text-slate-800'}>
            {course.description}
          </p>
        )}

        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs font-bold">
            <span>
              {t('dashboard.lessonsProgress', {
                done: course.completedLessons,
                total: course.totalLessons,
                pct: course.progressPercentage,
              })}
            </span>
          </div>
          <div className={isGameMode ? 'h-2 w-full overflow-hidden rounded-full bg-slate-800' : 'h-2.5 w-full overflow-hidden rounded border border-slate-900 bg-slate-100'}>
            <div
              style={{ width: `${course.progressPercentage}%` }}
              className={isGameMode ? 'h-full bg-gradient-to-r from-indigo-500 to-emerald-400' : 'h-full bg-slate-900'}
            />
          </div>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className={
            isGameMode
              ? 'rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200'
              : 'rounded-lg border-2 border-emerald-900 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-950'
          }
        >
          {toast}
        </div>
      )}

      {/* Modules & Lessons */}
      <section className="space-y-5">
        <h2 className="text-lg font-extrabold">{t('courseDetail.modulesTitle')}</h2>

        {modules.map((mod) => (
          <div key={mod.id} className={isGameMode ? 'game-card p-6 space-y-4' : 'academic-card p-6 space-y-4'}>
            <div>
              <h3 className="text-base font-extrabold">{mod.title}</h3>
              {mod.description && (
                <p className="mt-1 text-xs opacity-75">{mod.description}</p>
              )}
            </div>

            <div className="space-y-4">
              {mod.lessons.map((lesson) => {
                const locked = !lesson.prerequisiteStatus.satisfied;
                const done = lesson.progress.status === 'COMPLETED';
                const mins = Math.floor(lesson.progress.cumulativeActiveSeconds / 60);
                const secs = lesson.progress.cumulativeActiveSeconds % 60;

                return (
                  <article
                    key={lesson.id}
                    className={
                      isGameMode
                        ? 'rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3'
                        : 'rounded-xl border-2 border-slate-900 bg-slate-50 p-4 space-y-3'
                    }
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          ) : locked ? (
                            <Lock className="h-4 w-4 text-amber-400" />
                          ) : (
                            <Play className="h-4 w-4 text-indigo-400" />
                          )}
                          <h4 className="text-sm font-extrabold">{lesson.title}</h4>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] font-semibold opacity-75">
                          <span>{t('courseDetail.lessonType', { type: lesson.lessonType })}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {t('courseDetail.estimatedMinutes', { minutes: lesson.estimatedMinutes })}
                          </span>
                          <span>{t('courseDetail.activeTime', { minutes: mins, seconds: secs })}</span>
                          {lesson.videoDurationSeconds > 0 && (
                            <span>
                              {t('courseDetail.videoResume', {
                                seconds: lesson.progress.videoResumePositionSeconds,
                              })}
                            </span>
                          )}
                          {lesson.progress.scorePercentage !== null && (
                            <span>
                              {t('courseDetail.scoreLabel', {
                                score: formatLocalizedGrade(
                                  lesson.progress.scorePercentage,
                                  100,
                                  i18n.language
                                ),
                              })}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={
                          done
                            ? 'rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300'
                            : lesson.progress.status === 'IN_PROGRESS'
                              ? 'rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300'
                              : 'rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-slate-400'
                        }
                      >
                        {done
                          ? t('courseDetail.completedBadge')
                          : lesson.progress.status === 'IN_PROGRESS'
                            ? t('courseDetail.inProgressBadge')
                            : t('courseDetail.notStartedBadge')}
                      </span>
                    </div>

                    <p className="whitespace-pre-line text-xs opacity-90">{lesson.contentMarkdown}</p>

                    {/* 3 Key Takeaways (authored in course language) */}
                    {lesson.keyTakeaways.length > 0 && (
                      <div
                        className={
                          isGameMode
                            ? 'rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3'
                            : 'rounded-lg border border-slate-900 bg-white p-3'
                        }
                      >
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold">
                          <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                          <span>{t('courseDetail.keyTakeawaysTitle')}</span>
                        </div>
                        <ul className="list-disc space-y-1 pl-5 text-xs">
                          {lesson.keyTakeaways.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Controls */}
                    {locked ? (
                      <p className="text-xs font-bold text-amber-400">
                        {t('courseDetail.lockedNotice')}
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleSaveVideoResume(lesson)}
                          className={
                            isGameMode
                              ? 'rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-indigo-400'
                              : 'rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100'
                          }
                        >
                          {t('courseDetail.saveProgressButton')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCompleteLesson(lesson)}
                          className={
                            isGameMode
                              ? 'inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400'
                              : 'inline-flex items-center gap-1 rounded-lg border-2 border-slate-900 bg-slate-900 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-slate-800'
                          }
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{t('courseDetail.completeLessonButton')}</span>
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
