import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileWarning,
  Gavel,
  History,
  Scale,
  Sliders,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { examApi } from '../services/examApi';
import type {
  ExamSummary,
  GradeFormulaDto,
  GraderRoleSlot,
  RectificationDto,
  SubmissionGradeRow,
} from '../types/exam';

export function GradingPage() {
  const { examId } = useParams<{ examId: string }>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameMode } = useThemeMode();

  const [exam, setExam] = useState<ExamSummary | null>(null);
  const [rows, setRows] = useState<SubmissionGradeRow[]>([]);
  const [rectifications, setRectifications] = useState<RectificationDto[]>([]);
  const [formula, setFormula] = useState<GradeFormulaDto | null>(null);

  // Active review modal/inline state
  const [selectedAttemptId, setSelectedAttemptId] = useState<string>('');
  const [reviewSlot, setReviewSlot] = useState<GraderRoleSlot>('GRADER_1');
  const [reviewScore, setReviewScore] = useState<number>(15);
  const [reviewNotes, setReviewNotes] = useState<string>('');

  // Rectification state
  const [rectAttemptId, setRectAttemptId] = useState<string>('');
  const [rectScore, setRectScore] = useState<number>(16);
  const [rectReason, setRectReason] = useState<string>('');

  // Formula state
  const [examW, setExamW] = useState(0.6);
  const [assignW, setAssignW] = useState(0.3);
  const [partW, setPartW] = useState(0.1);

  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isJuryRole = user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';

  const loadAll = useCallback(async () => {
    if (!examId) return;
    setError(null);
    try {
      const [allExams, subs, rects] = await Promise.all([
        examApi.listExams(),
        examApi.listSubmissions(examId),
        examApi.listRectifications(examId),
      ]);
      const found = allExams.find((e) => e.id === examId) ?? null;
      setExam(found);
      setRows(subs);
      setRectifications(rects);

      if (subs.length > 0 && !selectedAttemptId) {
        setSelectedAttemptId(subs[0].attemptId);
        setRectAttemptId(subs[0].attemptId);
      }

      if (found) {
        const f = await examApi.getCourseFormula(found.courseId);
        setFormula(f);
        setExamW(f.examWeight);
        setAssignW(f.assignmentWeight);
        setPartW(f.participationWeight);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('grading.loadError'));
    }
  }, [examId, selectedAttemptId, t]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAttemptId) return;
    setError(null);
    setToast(null);
    try {
      await examApi.submitReview(selectedAttemptId, reviewSlot, reviewScore, reviewNotes);
      setReviewNotes('');
      setToast(t('grading.reviewSaved'));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('grading.actionError'));
    }
  };

  const handleJuryPublish = async () => {
    if (!examId) return;
    setError(null);
    setToast(null);
    try {
      await examApi.juryValidateAndPublish(examId);
      setToast(t('grading.juryPublishedToast'));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('grading.actionError'));
    }
  };

  const handleRectify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rectAttemptId) return;
    setError(null);
    setToast(null);
    try {
      await examApi.rectifyGrade(rectAttemptId, rectScore, rectReason);
      setRectReason('');
      setToast(t('grading.rectificationSaved'));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('grading.actionError'));
    }
  };

  const handleUpdateFormula = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    setError(null);
    setToast(null);
    try {
      const updated = await examApi.updateCourseFormula(exam.courseId, examW, assignW, partW);
      setFormula(updated);
      setToast(t('grading.formulaSaved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('grading.actionError'));
    }
  };

  const cardClass = isGameMode
    ? 'rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl'
    : 'rounded-xl border-2 border-slate-900 bg-white p-5';

  const inputClass = isGameMode
    ? 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none'
    : 'w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-xs text-slate-950';

  const gradesPublished = exam?.gradesPublished ?? false;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/exams" className="inline-flex items-center gap-1 text-xs opacity-75 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('grading.backToExams')}
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Scale className="h-6 w-6 text-emerald-400" />
            {t('grading.title')}
          </h1>
          {exam && (
            <p className="text-sm opacity-75">
              {exam.courseCode} · {exam.title}
            </p>
          )}
        </div>

        {isJuryRole && exam && !gradesPublished && (
          <button
            type="button"
            onClick={() => void handleJuryPublish()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500"
          >
            <Gavel className="h-4 w-4" />
            {t('grading.juryPublishButton')}
          </button>
        )}

        {gradesPublished && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-extrabold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {t('grading.gradesPublishedBadge')}
          </span>
        )}
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-400">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-400">
          {error}
        </div>
      )}

      {/* Submissions Roster */}
      <section className={cardClass}>
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
          <ClipboardCheck className="h-4 w-4 text-indigo-400" />
          {t('grading.rosterTitle')} ({rows.length})
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/60 opacity-70">
              <tr>
                <th className="pb-2 pr-3">{t('grading.colLearner')}</th>
                <th className="pb-2 pr-3">{t('grading.colAttemptStatus')}</th>
                <th className="pb-2 pr-3">{t('grading.colGradingStatus')}</th>
                <th className="pb-2 pr-3">{t('grading.colAutoScore')}</th>
                <th className="pb-2 pr-3">{t('grading.colFinalScore')}</th>
                <th className="pb-2">{t('grading.colReviews')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {rows.map((r) => (
                <tr key={r.attemptId}>
                  <td className="py-3 pr-3">
                    <div className="font-bold">{r.learnerName}</div>
                    <div className="text-[11px] opacity-65">{r.learnerEmail}</div>
                  </td>
                  <td className="py-3 pr-3">{r.attemptStatus}</td>
                  <td className="py-3 pr-3">
                    <span
                      className={
                        r.gradingStatus === 'ARBITRATION_REQUIRED'
                          ? 'rounded-full bg-rose-500/20 px-2 py-0.5 font-bold text-rose-400'
                          : r.gradingStatus === 'PUBLISHED'
                            ? 'rounded-full bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-400'
                            : 'rounded-full bg-indigo-500/20 px-2 py-0.5 font-bold text-indigo-400'
                      }
                    >
                      {r.gradingStatus}
                    </span>
                  </td>
                  <td className="py-3 pr-3">
                    {r.autoScore !== null ? `${r.autoScore} / ${r.maxScore}` : '—'}
                  </td>
                  <td className="py-3 pr-3 font-extrabold">
                    {r.finalScore !== null ? `${r.finalScore} / ${r.maxScore}` : '—'}
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {r.reviews.map((rev) => (
                        <span
                          key={rev.id}
                          className="rounded-lg border border-slate-700 bg-slate-950/60 px-2 py-0.5 text-[11px]"
                        >
                          {rev.slot}: <strong>{rev.awardedScore}</strong>
                        </span>
                      ))}
                      {r.reviews.length === 0 && <span className="opacity-60">—</span>}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center opacity-70">
                    {t('grading.noSubmissions')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Action Forms Grid */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Double-Blind Review Form (before publication) OR Audited Rectification Form (after publication) */}
        {!gradesPublished ? (
          <form onSubmit={handleSubmitReview} className={`${cardClass} space-y-3`}>
            <h3 className="text-sm font-bold">{t('grading.submitReviewTitle')}</h3>
            <p className="text-xs opacity-70">{t('grading.doubleBlindHint')}</p>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.selectAttempt')}</label>
              <select
                className={inputClass}
                value={selectedAttemptId}
                onChange={(e) => setSelectedAttemptId(e.target.value)}
                required
              >
                {rows.map((r) => (
                  <option key={r.attemptId} value={r.attemptId}>
                    {r.learnerName} ({r.gradingStatus})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t('grading.graderSlot')}</label>
                <select
                  className={inputClass}
                  value={reviewSlot}
                  onChange={(e) => setReviewSlot(e.target.value as GraderRoleSlot)}
                >
                  <option value="GRADER_1">GRADER_1</option>
                  <option value="GRADER_2">GRADER_2</option>
                  {isJuryRole && <option value="ARBITRATOR">ARBITRATOR</option>}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t('grading.awardedScore')}</label>
                <input
                  type="number"
                  min={0}
                  max={exam?.maxScore ?? 20}
                  step={0.25}
                  className={inputClass}
                  value={reviewScore}
                  onChange={(e) => setReviewScore(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.rubricNotes')}</label>
              <textarea
                rows={2}
                className={inputClass}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={!selectedAttemptId}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {t('grading.submitReviewButton')}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRectify} className={`${cardClass} space-y-3`}>
            <h3 className="flex items-center gap-2 text-sm font-bold text-amber-400">
              <FileWarning className="h-4 w-4" />
              {t('grading.rectifyTitle')}
            </h3>
            <p className="text-xs opacity-75">{t('grading.rectifyHint')}</p>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.selectAttempt')}</label>
              <select
                className={inputClass}
                value={rectAttemptId}
                onChange={(e) => setRectAttemptId(e.target.value)}
                required
              >
                {rows.map((r) => (
                  <option key={r.attemptId} value={r.attemptId}>
                    {r.learnerName} (Current: {r.finalScore ?? 0})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.newScoreLabel')}</label>
              <input
                type="number"
                min={0}
                max={exam?.maxScore ?? 20}
                step={0.25}
                className={inputClass}
                value={rectScore}
                onChange={(e) => setRectScore(Number(e.target.value))}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.rectifyReasonLabel')}</label>
              <textarea
                rows={2}
                minLength={5}
                className={inputClass}
                value={rectReason}
                onChange={(e) => setRectReason(e.target.value)}
                placeholder={t('grading.rectifyReasonPlaceholder')}
                required
              />
            </div>

            <button
              type="submit"
              disabled={!isJuryRole || !rectAttemptId}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              {t('grading.rectifyButton')}
            </button>
          </form>
        )}

        {/* Course Weighted Formula */}
        <form onSubmit={handleUpdateFormula} className={`${cardClass} space-y-3`}>
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Sliders className="h-4 w-4 text-indigo-400" />
            {t('grading.formulaTitle')}
          </h3>
          <p className="text-xs opacity-70">{t('grading.formulaHint')}</p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.weightExam')}</label>
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                className={inputClass}
                value={examW}
                onChange={(e) => setExamW(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.weightAssignment')}</label>
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                className={inputClass}
                value={assignW}
                onChange={(e) => setAssignW(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t('grading.weightParticipation')}</label>
              <input
                type="number"
                min={0}
                max={1}
                step={0.05}
                className={inputClass}
                value={partW}
                onChange={(e) => setPartW(Number(e.target.value))}
              />
            </div>
          </div>
          {formula && (
            <p className="text-[11px] opacity-70">
              Sum: {(examW + assignW + partW).toFixed(2)} (must equal 1.00)
            </p>
          )}
          <button
            type="submit"
            className="rounded-xl border border-indigo-500/50 bg-indigo-500/15 px-4 py-2 text-xs font-bold text-indigo-300 hover:bg-indigo-500/25"
          >
            {t('grading.saveFormulaButton')}
          </button>
        </form>
      </section>

      {/* Immutable Grade Rectification Audit Log */}
      <section className={cardClass}>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
          <History className="h-4 w-4 text-amber-400" />
          {t('grading.auditTrailTitle')} ({rectifications.length})
        </h2>
        {rectifications.length === 0 ? (
          <p className="text-xs opacity-70">{t('grading.noRectifications')}</p>
        ) : (
          <div className="space-y-2">
            {rectifications.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold">{rec.learnerName}</span>:{' '}
                  <span className="line-through opacity-60">{rec.oldScore}</span> →{' '}
                  <span className="font-extrabold text-emerald-400">{rec.newScore}</span>
                  <p className="mt-0.5 opacity-80">{rec.reason}</p>
                </div>
                <div className="text-right text-[11px] opacity-70">
                  <div>{rec.authorName}</div>
                  <div>{new Date(rec.createdAt).toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
