import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Clock,
  FileCheck2,
  Lock,
  PlayCircle,
  PlusCircle,
  Radar,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { curriculumApi } from '../services/curriculumApi';
import { examApi } from '../services/examApi';
import type { CourseSummary } from '../types/eduflow';
import type {
  Difficulty,
  ExamMode,
  ExamSummary,
  QuestionBankItem,
  QuestionOption,
  QuestionType,
} from '../types/exam';

export function ExamsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameMode } = useThemeMode();

  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [activeTab, setActiveTab] = useState<'exams' | 'bank' | 'create'>('exams');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Question form state
  const [qTopic, setQTopic] = useState('');
  const [qDifficulty, setQDifficulty] = useState<Difficulty>('EASY');
  const [qType, setQType] = useState<QuestionType>('SINGLE_CHOICE');
  const [qPrompt, setQPrompt] = useState('');
  const [qPoints, setQPoints] = useState(2);
  const [qOptionsRaw, setQOptionsRaw] = useState('a:Option A\nb:Option B\nc:Option C');
  const [qCorrectRaw, setQCorrectRaw] = useState('a');
  const [qRubric, setQRubric] = useState('');

  // Create Exam form state
  const [exTitle, setExTitle] = useState('');
  const [exDesc, setExDesc] = useState('');
  const [exMode, setExMode] = useState<ExamMode>('OFFICIAL_PROCTORED');
  const [exDuration, setExDuration] = useState(45);
  const [exMaxScore, setExMaxScore] = useState(20);
  const [exEasy, setExEasy] = useState(2);
  const [exMedium, setExMedium] = useState(2);
  const [exHard, setExHard] = useState(1);
  const [exDoubleBlind, setExDoubleBlind] = useState(true);
  const [exInstructions, setExInstructions] = useState('');

  const canAuthor =
    user?.role === 'INSTRUCTOR' || user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';
  const canProctor = canAuthor || user?.role === 'PROCTOR';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [examList, courseList] = await Promise.all([
        examApi.listExams(),
        curriculumApi.listCourses(),
      ]);
      setExams(examList);
      setCourses(courseList);
      if (!selectedCourseId && courseList.length > 0) {
        setSelectedCourseId(courseList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('exams.loadError'));
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const loadQuestions = useCallback(async (courseId: string) => {
    if (!courseId || !canAuthor) return;
    try {
      const list = await examApi.listQuestions(courseId);
      setQuestions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('exams.loadError'));
    }
  }, [canAuthor]);

  useEffect(() => {
    if (activeTab === 'bank' && selectedCourseId && canAuthor) {
      void loadQuestions(selectedCourseId);
    }
  }, [activeTab, selectedCourseId, canAuthor, loadQuestions]);

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setError(null);
    setMessage(null);

    const options: QuestionOption[] =
      qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE' || qType === 'TRUE_FALSE' || qType === 'MATCHING'
        ? qOptionsRaw
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
              const [id, ...rest] = line.split(':');
              return { id: id.trim(), text: rest.join(':').trim() || id.trim() };
            })
        : [];

    let answerKey: Record<string, unknown> = {};
    if (qType === 'SINGLE_CHOICE' || qType === 'TRUE_FALSE') {
      answerKey = { correctOptionId: qCorrectRaw.trim() };
    } else if (qType === 'MULTIPLE_CHOICE') {
      answerKey = {
        correctOptionIds: qCorrectRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
    } else if (qType === 'FILL_IN_BLANK') {
      answerKey = {
        acceptedAnswers: qCorrectRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
    } else if (qType === 'MATCHING') {
      const pairs: Record<string, string> = {};
      qCorrectRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((pair) => {
          const [k, v] = pair.split('=');
          if (k && v) pairs[k.trim()] = v.trim();
        });
      answerKey = { pairs };
    }

    try {
      await examApi.createQuestion({
        courseId: selectedCourseId,
        topic: qTopic,
        difficulty: qDifficulty,
        questionType: qType,
        prompt: qPrompt,
        options,
        answerKey,
        rubricText: qRubric || undefined,
        points: qPoints,
      });
      setQPrompt('');
      setQTopic('');
      setMessage(t('exams.questionCreated'));
      await loadQuestions(selectedCourseId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('exams.actionError'));
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setError(null);
    setMessage(null);
    const now = new Date();
    const closes = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    try {
      await examApi.createExam({
        courseId: selectedCourseId,
        title: exTitle,
        description: exDesc || undefined,
        examMode: exMode,
        opensAt: now.toISOString(),
        closesAt: closes.toISOString(),
        durationMinutes: exDuration,
        maxScore: exMaxScore,
        selectionPolicy: { easyCount: exEasy, mediumCount: exMedium, hardCount: exHard },
        shuffleQuestions: true,
        shuffleOptions: true,
        subjectInstructions: exInstructions || undefined,
        doubleBlindEnabled: exDoubleBlind,
      });
      setExTitle('');
      setExDesc('');
      setExInstructions('');
      setMessage(t('exams.examCreated'));
      setActiveTab('exams');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('exams.actionError'));
    }
  };

  const cardClass = isGameMode
    ? 'rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl'
    : 'rounded-xl border-2 border-slate-900 bg-white p-5';

  const inputClass = isGameMode
    ? 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-400 focus:outline-none'
    : 'w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-sm text-slate-950 focus:outline-none';

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t('exams.hubTitle')}</h1>
          <p className="mt-1 text-sm opacity-75">{t('exams.hubSubtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('exams')}
            className={
              activeTab === 'exams'
                ? 'rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white'
                : isGameMode
                  ? 'rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300'
                  : 'rounded-lg border-2 border-slate-900 bg-slate-100 px-4 py-2 text-xs font-bold text-slate-900'
            }
          >
            {t('exams.tabCatalog')} ({exams.length})
          </button>

          {canAuthor && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('bank')}
                className={
                  activeTab === 'bank'
                    ? 'rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white'
                    : isGameMode
                      ? 'rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300'
                      : 'rounded-lg border-2 border-slate-900 bg-slate-100 px-4 py-2 text-xs font-bold text-slate-900'
                }
              >
                {t('exams.tabQuestionBank')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className={
                  activeTab === 'create'
                    ? 'rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white'
                    : isGameMode
                      ? 'rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300'
                      : 'rounded-lg border-2 border-slate-900 bg-slate-100 px-4 py-2 text-xs font-bold text-slate-900'
                }
              >
                <span className="inline-flex items-center gap-1.5">
                  <PlusCircle className="h-3.5 w-3.5" />
                  {t('exams.tabCreateExam')}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-400">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-400">
          {error}
        </div>
      )}

      {/* TAB 1: EXAMS CATALOG */}
      {activeTab === 'exams' && (
        <section className="grid gap-5 md:grid-cols-2">
          {loading ? (
            <div className={cardClass}>{t('exams.loading')}</div>
          ) : exams.length === 0 ? (
            <div className={cardClass}>{t('exams.empty')}</div>
          ) : (
            exams.map((exam) => (
              <article key={exam.id} className={`${cardClass} flex flex-col justify-between gap-4`}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-bold text-indigo-400">
                      {exam.courseCode}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={
                          exam.examMode === 'OFFICIAL_PROCTORED'
                            ? 'inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-400'
                            : 'inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400'
                        }
                      >
                        {exam.examMode === 'OFFICIAL_PROCTORED' ? (
                          <ShieldAlert className="h-3 w-3" />
                        ) : (
                          <FileCheck2 className="h-3 w-3" />
                        )}
                        {exam.examMode === 'OFFICIAL_PROCTORED'
                          ? t('exams.modeOfficial')
                          : t('exams.modePractice')}
                      </span>

                      {exam.subjectEncryptedAtRest && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                          <Lock className="h-3 w-3" />
                          AES-256
                        </span>
                      )}

                      {exam.doubleBlindEnabled && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-400">
                          <Scale className="h-3 w-3" />
                          {t('exams.doubleBlindBadge')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-lg font-bold">{exam.title}</h2>
                    {exam.description && <p className="mt-1 text-xs opacity-75">{exam.description}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs opacity-80">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {t('exams.durationMin', { min: exam.durationMinutes })}
                    </span>
                    <span>
                      {t('exams.maxScoreLabel', { max: exam.maxScore })}
                    </span>
                    <span
                      className={
                        exam.windowOpen ? 'font-bold text-emerald-400' : 'font-bold text-rose-400'
                      }
                    >
                      {exam.windowOpen ? t('exams.windowOpen') : t('exams.windowClosed')}
                    </span>
                  </div>

                  {exam.myAttemptStatus && (
                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs">
                      <span className="font-bold">{t('exams.myAttemptStatus')}: </span>
                      <span>{exam.myAttemptStatus}</span>
                      {exam.myPublishedScore !== null && (
                        <span className="ml-3 font-bold text-emerald-400">
                          {t('exams.publishedScore', {
                            score: exam.myPublishedScore,
                            max: exam.maxScore,
                          })}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/40 pt-3">
                  {exam.windowOpen && exam.prerequisitesSatisfied && (
                    <Link
                      to={`/exams/${exam.id}/take`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500"
                    >
                      <PlayCircle className="h-4 w-4" />
                      {exam.myAttemptStatus === 'IN_PROGRESS'
                        ? t('exams.resumeExam')
                        : exam.myAttemptStatus
                          ? t('exams.viewSubmission')
                          : t('exams.startExam')}
                    </Link>
                  )}

                  {canProctor && (
                    <Link
                      to={`/exams/${exam.id}/proctor`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/20"
                    >
                      <Radar className="h-4 w-4" />
                      {t('exams.openProctorRoom')}
                    </Link>
                  )}

                  {canAuthor && (
                    <Link
                      to={`/exams/${exam.id}/grading`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {t('exams.openGrading')}
                    </Link>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 2: QUESTION BANK */}
      {activeTab === 'bank' && canAuthor && (
        <section className="grid gap-6 lg:grid-cols-5">
          <div className={`${cardClass} space-y-4 lg:col-span-2`}>
            <h2 className="text-base font-bold">{t('exams.addQuestionTitle')}</h2>
            <form onSubmit={handleCreateQuestion} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t('exams.courseLabel')}</label>
                <select
                  className={inputClass}
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t('exams.topicLabel')}</label>
                  <input
                    className={inputClass}
                    value={qTopic}
                    onChange={(e) => setQTopic(e.target.value)}
                    required
                    placeholder="e.g. Graphs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t('exams.pointsLabel')}</label>
                  <input
                    type="number"
                    min={1}
                    step={0.5}
                    className={inputClass}
                    value={qPoints}
                    onChange={(e) => setQPoints(Number(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t('exams.difficultyLabel')}</label>
                  <select
                    className={inputClass}
                    value={qDifficulty}
                    onChange={(e) => setQDifficulty(e.target.value as Difficulty)}
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t('exams.typeLabel')}</label>
                  <select
                    className={inputClass}
                    value={qType}
                    onChange={(e) => setQType(e.target.value as QuestionType)}
                  >
                    <option value="SINGLE_CHOICE">SINGLE_CHOICE</option>
                    <option value="MULTIPLE_CHOICE">MULTIPLE_CHOICE</option>
                    <option value="TRUE_FALSE">TRUE_FALSE</option>
                    <option value="FILL_IN_BLANK">FILL_IN_BLANK</option>
                    <option value="MATCHING">MATCHING</option>
                    <option value="FREE_TEXT">FREE_TEXT</option>
                    <option value="CODE">CODE</option>
                    <option value="FILE_UPLOAD">FILE_UPLOAD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">{t('exams.promptLabel')}</label>
                <textarea
                  rows={3}
                  className={inputClass}
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  required
                />
              </div>

              {(qType === 'SINGLE_CHOICE' ||
                qType === 'MULTIPLE_CHOICE' ||
                qType === 'TRUE_FALSE' ||
                qType === 'MATCHING') && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t('exams.optionsLabel')}</label>
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={qOptionsRaw}
                    onChange={(e) => setQOptionsRaw(e.target.value)}
                  />
                </div>
              )}

              {qType !== 'FREE_TEXT' && qType !== 'CODE' && qType !== 'FILE_UPLOAD' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">{t('exams.answerKeyLabel')}</label>
                  <input
                    className={inputClass}
                    value={qCorrectRaw}
                    onChange={(e) => setQCorrectRaw(e.target.value)}
                    placeholder="a  |  a,b  |  A=1,B=2"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold">{t('exams.rubricLabel')}</label>
                <input
                  className={inputClass}
                  value={qRubric}
                  onChange={(e) => setQRubric(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
              >
                {t('exams.saveQuestionButton')}
              </button>
            </form>
          </div>

          <div className={`${cardClass} space-y-3 lg:col-span-3`}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                {t('exams.bankItemsTitle')} ({questions.length})
              </h2>
            </div>
            <div className="space-y-2.5">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-800/50 bg-slate-950/30 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-indigo-400">
                      [{q.difficulty}] {q.questionType} · {q.topic}
                    </span>
                    <span className="font-semibold">{q.points} pts</span>
                  </div>
                  <p className="mt-1.5 text-sm">{q.prompt}</p>
                </div>
              ))}
              {questions.length === 0 && (
                <p className="text-xs opacity-70">{t('exams.emptyBank')}</p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: CREATE EXAM */}
      {activeTab === 'create' && canAuthor && (
        <section className={`${cardClass} max-w-2xl`}>
          <h2 className="mb-4 text-base font-bold">{t('exams.createExamTitle')}</h2>
          <form onSubmit={handleCreateExam} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t('exams.courseLabel')}</label>
                <select
                  className={inputClass}
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t('exams.examModeLabel')}</label>
                <select
                  className={inputClass}
                  value={exMode}
                  onChange={(e) => setExMode(e.target.value as ExamMode)}
                >
                  <option value="OFFICIAL_PROCTORED">OFFICIAL_PROCTORED</option>
                  <option value="PRACTICE_QUIZ">PRACTICE_QUIZ</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('exams.examTitleLabel')}</label>
              <input
                className={inputClass}
                value={exTitle}
                onChange={(e) => setExTitle(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('exams.descriptionLabel')}</label>
              <input
                className={inputClass}
                value={exDesc}
                onChange={(e) => setExDesc(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className="mb-1 block text-xs font-semibold">{t('exams.durationLabel')}</label>
                <input
                  type="number"
                  min={1}
                  className={inputClass}
                  value={exDuration}
                  onChange={(e) => setExDuration(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{t('exams.maxScoreInput')}</label>
                <input
                  type="number"
                  min={1}
                  className={inputClass}
                  value={exMaxScore}
                  onChange={(e) => setExMaxScore(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Easy</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={exEasy}
                  onChange={(e) => setExEasy(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Medium</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={exMedium}
                  onChange={(e) => setExMedium(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Hard</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={exHard}
                  onChange={(e) => setExHard(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{t('exams.encryptedInstructionsLabel')}</label>
              <textarea
                rows={2}
                className={inputClass}
                value={exInstructions}
                onChange={(e) => setExInstructions(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={exDoubleBlind}
                onChange={(e) => setExDoubleBlind(e.target.checked)}
              />
              {t('exams.enableDoubleBlind')}
            </label>

            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
            >
              {t('exams.createExamButton')}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
