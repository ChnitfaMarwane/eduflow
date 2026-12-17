import { AnimatePresence, motion } from 'framer-motion';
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
import { GameButton } from '../components/ui/GameButton';
import { GameCard } from '../components/ui/GameCard';
import { useThemeMode } from '../context/ThemeModeContext';
import { curriculumApi } from '../services/curriculumApi';
import type { CourseDetail, LessonDetail } from '../types/eduflow';
import { formatLocalizedGrade } from '../utils/formatters';

export function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();

  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [celebratingLessonId, setCelebratingLessonId] = useState<string | null>(null);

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
    setCelebratingLessonId(lesson.id);
    setToast(t('courseDetail.xpClaimedToast'));
    window.setTimeout(() => setCelebratingLessonId(null), 1600);
    await loadDetail();
  };

  if (loading || !detail) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200/70" />
      </main>
    );
  }

  const { course, modules } = detail;
  const totalStages = Math.max(1, course.totalLessons);
  const currentStage = Math.min(totalStages, course.completedLessons + 1);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          <span>{t('courseDetail.backToDashboard')}</span>
        </Link>
        <Link
          to="/skill-tree"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0056D2] hover:underline"
        >
          <GitBranch className="h-4 w-4" />
          <span>{t('courseDetail.backToSkillTree')}</span>
        </Link>
      </div>

      {/* Top Stage Progress Chrome + Course Banner */}
      <GameCard variant="quest" className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[#0056D2]">
              {course.code}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] uppercase text-slate-700">
              <Languages className="h-3 w-3" />
              {t('dashboard.courseLanguage', { lang: course.language.toUpperCase() })}
            </span>
          </div>

          <span
            className={
              isGameSkin
                ? 'inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-amber-100 px-3 py-1 font-display text-xs font-bold text-amber-900'
                : 'inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-slate-700'
            }
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {t('courseDetail.stageProgress', { current: currentStage, total: totalStages })}
          </span>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">{course.title}</h1>
          {course.description && <p className="mt-1.5 text-sm text-slate-600">{course.description}</p>}
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs font-bold text-slate-600">
            <span>
              {t('dashboard.lessonsProgress', {
                done: course.completedLessons,
                total: course.totalLessons,
                pct: course.progressPercentage,
              })}
            </span>
            <span className="text-amber-600">+50 XP / stage</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              style={{ width: `${course.progressPercentage}%` }}
              className={
                isGameSkin
                  ? 'h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-500 transition-all duration-500'
                  : 'h-full rounded-full bg-[#0056D2] transition-all duration-300'
              }
            />
          </div>
        </div>
      </GameCard>

      {toast && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800"
        >
          {toast}
        </div>
      )}

      {/* Modules & Legible Framed Lesson Scrolls */}
      <section className="space-y-5">
        <h2 className="text-lg font-bold">{t('courseDetail.modulesTitle')}</h2>

        {modules.map((mod) => (
          <GameCard key={mod.id} variant="parchment" className="p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{mod.title}</h3>
              {mod.description && <p className="mt-1 text-xs text-slate-600">{mod.description}</p>}
            </div>

            <div className="space-y-4">
              {mod.lessons.map((lesson, idx) => {
                const locked = !lesson.prerequisiteStatus.satisfied;
                const done = lesson.progress.status === 'COMPLETED';
                const mins = Math.floor(lesson.progress.cumulativeActiveSeconds / 60);
                const secs = lesson.progress.cumulativeActiveSeconds % 60;
                const isCelebrating = celebratingLessonId === lesson.id;

                return (
                  <article
                    key={lesson.id}
                    className={`relative overflow-hidden p-5 space-y-3.5 ${
                      isGameSkin
                        ? 'rounded-2xl border-2 border-amber-200/80 bg-white shadow-sm'
                        : 'rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    {/* Sparkle Celebration Overlay */}
                    <AnimatePresence>
                      {isCelebrating && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, y: -16 }}
                          className="pointer-events-none absolute right-4 top-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 font-display text-xs font-bold text-amber-950 shadow-lg"
                        >
                          <Sparkles className="h-4 w-4" />
                          +50 XP!
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          {done ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                          ) : locked ? (
                            <Lock className="h-4 w-4 text-amber-500" />
                          ) : (
                            <Play className="h-4 w-4 text-[#0056D2]" />
                          )}
                          <h4 className="text-sm font-bold text-slate-900">
                            {idx + 1}. {lesson.title}
                          </h4>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500">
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

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          <Sparkles className="h-3 w-3" />
                          +50 XP
                        </span>
                        <span
                          className={
                            done
                              ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800'
                              : lesson.progress.status === 'IN_PROGRESS'
                                ? 'rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800'
                                : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-600'
                          }
                        >
                          {done
                            ? t('courseDetail.completedBadge')
                            : lesson.progress.status === 'IN_PROGRESS'
                              ? t('courseDetail.inProgressBadge')
                              : t('courseDetail.notStartedBadge')}
                        </span>
                      </div>
                    </div>

                    {/* Clean Legible Lesson Content Canvas */}
                    <div className="rounded-xl border border-slate-200/80 bg-white p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                      {lesson.contentMarkdown}
                    </div>

                    {/* 3 Key Takeaways */}
                    {lesson.keyTakeaways.length > 0 && (
                      <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-sky-900">
                          <Lightbulb className="h-4 w-4 text-amber-500" />
                          <span>{t('courseDetail.keyTakeawaysTitle')}</span>
                        </div>
                        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                          {lesson.keyTakeaways.map((tip, i) => (
                            <li key={i}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Action Buttons */}
                    {locked ? (
                      <p className="text-xs font-semibold text-amber-700">
                        {t('courseDetail.lockedNotice')}
                      </p>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {lesson.videoDurationSeconds > 0 && (
                          <GameButton
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleSaveVideoResume(lesson)}
                          >
                            {t('courseDetail.saveProgressButton')}
                          </GameButton>
                        )}
                        <GameButton
                          type="button"
                          variant="play"
                          size="sm"
                          onClick={() => void handleCompleteLesson(lesson)}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>
                            {isGameSkin
                              ? t('courseDetail.completeStageXpButton')
                              : t('courseDetail.completeLessonButton')}
                          </span>
                        </GameButton>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </GameCard>
        ))}
      </section>
    </main>
  );
}
