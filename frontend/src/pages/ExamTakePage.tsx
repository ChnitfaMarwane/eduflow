import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CloudOff,
  CloudUpload,
  Maximize2,
  Megaphone,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { examApi } from '../services/examApi';
import { offlineExamQueue } from '../services/offlineExamQueue';
import { EduFlowStompClient } from '../services/stompClient';
import type {
  CandidateQuestion,
  ExamAttemptSession,
  IncidentType,
  SaveAnswerPayload,
} from '../types/exam';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ExamTakePage() {
  const { examId } = useParams<{ examId: string }>();
  const { t } = useTranslation();
  const { user } = useAuth();

  const [session, setSession] = useState<ExamAttemptSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, Record<string, unknown>>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingOfflineCount, setPendingOfflineCount] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [incidentBanner, setIncidentBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs for authoritative timer, sequence numbers, and response timing
  const serverClockOffsetMs = useRef<number>(0);
  const deadlineEpochMs = useRef<number>(0);
  const seqRef = useRef<number>(1);
  const questionStartRef = useRef<Record<string, number>>({});
  const dirtyQuestionIdsRef = useRef<Set<string>>(new Set());
  const answersRef = useRef<Record<string, Record<string, unknown>>>({});
  const sessionRef = useRef<ExamAttemptSession | null>(null);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const computeRemaining = useCallback(() => {
    if (!deadlineEpochMs.current) return 0;
    const estimatedServerNow = Date.now() + serverClockOffsetMs.current;
    return Math.max(0, Math.floor((deadlineEpochMs.current - estimatedServerNow) / 1000));
  }, []);

  const syncServerClock = useCallback((serverNowIso: string, deadlineIso?: string) => {
    const serverMs = Date.parse(serverNowIso);
    if (!Number.isNaN(serverMs)) {
      serverClockOffsetMs.current = serverMs - Date.now();
    }
    if (deadlineIso) {
      const dl = Date.parse(deadlineIso);
      if (!Number.isNaN(dl)) {
        deadlineEpochMs.current = dl;
      }
    }
    setRemainingSeconds(computeRemaining());
  }, [computeRemaining]);

  const logIncident = useCallback(async (type: IncidentType, details?: string) => {
    const cur = sessionRef.current;
    if (!cur || cur.status !== 'IN_PROGRESS' || cur.examMode !== 'OFFICIAL_PROCTORED') return;
    setIncidentBanner(`${t('examRunner.incidentLogged')}: ${type}`);
    try {
      await examApi.reportIncident(cur.attemptId, type, details);
    } catch {
      // Ignore network errors while logging incident
    }
  }, [t]);

  const buildPayload = useCallback((questionId: string): SaveAnswerPayload => {
    const startedAt = questionStartRef.current[questionId] ?? Date.now();
    const elapsedMs = Math.max(0, Date.now() - startedAt);
    const seq = seqRef.current++;
    return {
      questionId,
      payload: answersRef.current[questionId] ?? {},
      clientSavedAt: new Date().toISOString(),
      responseTimeMs: elapsedMs,
      clientSequence: seq,
    };
  }, []);

  const flushOfflineQueue = useCallback(async (attemptId: string) => {
    const queued = await offlineExamQueue.listByAttempt(attemptId);
    setPendingOfflineCount(queued.length);
    if (queued.length === 0) return;

    try {
      const ack = await examApi.saveAnswersBatch(attemptId, queued);
      await offlineExamQueue.removeSynced(attemptId, queued);
      const remaining = await offlineExamQueue.listByAttempt(attemptId);
      setPendingOfflineCount(remaining.length);
      setLastSyncedAt(ack.serverNowUtc);
      syncServerClock(ack.serverNowUtc);
    } catch {
      // Keep queued in IndexedDB until network returns
    }
  }, [syncServerClock]);

  const saveAnswerNow = useCallback(
    async (questionId: string) => {
      const cur = sessionRef.current;
      if (!cur || cur.status !== 'IN_PROGRESS') return;

      const entry = buildPayload(questionId);
      // Always stage in IndexedDB first if offline, or fallback to IndexedDB on network failure
      if (!navigator.onLine) {
        await offlineExamQueue.enqueue(cur.attemptId, entry);
        const queued = await offlineExamQueue.listByAttempt(cur.attemptId);
        setPendingOfflineCount(queued.length);
        dirtyQuestionIdsRef.current.delete(questionId);
        return;
      }

      try {
        const ack = await examApi.saveSingleAnswer(cur.attemptId, entry);
        dirtyQuestionIdsRef.current.delete(questionId);
        setLastSyncedAt(ack.serverNowUtc);
        syncServerClock(ack.serverNowUtc);
      } catch {
        await offlineExamQueue.enqueue(cur.attemptId, entry);
        const queued = await offlineExamQueue.listByAttempt(cur.attemptId);
        setPendingOfflineCount(queued.length);
      }
    },
    [buildPayload, syncServerClock]
  );

  // Initialize / Resume attempt
  useEffect(() => {
    if (!examId) return;
    let cancelled = false;

    async function init() {
      setLoading(true);
      setError(null);
      try {
        const data = await examApi.startOrResumeAttempt(examId!);
        if (cancelled) return;

        setSession(data);
        syncServerClock(data.serverNowUtc, data.effectiveDeadlineAt);

        // Hydrate answers from server + any pending local IndexedDB entries
        const hydrated: Record<string, Record<string, unknown>> = {};
        let maxSeq = 1;
        Object.values(data.savedAnswers).forEach((ans) => {
          hydrated[ans.questionId] = ans.payload;
          if (ans.clientSequence >= maxSeq) maxSeq = ans.clientSequence + 1;
        });

        const queued = await offlineExamQueue.listByAttempt(data.attemptId);
        queued.forEach((item) => {
          hydrated[item.questionId] = item.payload;
          if (item.clientSequence >= maxSeq) maxSeq = item.clientSequence + 1;
        });

        seqRef.current = maxSeq;
        setPendingOfflineCount(queued.length);
        setAnswers(hydrated);

        const now = Date.now();
        data.questions.forEach((q) => {
          questionStartRef.current[q.questionId] = now;
        });

        if (queued.length > 0 && navigator.onLine && data.status === 'IN_PROGRESS') {
          void flushOfflineQueue(data.attemptId);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t('examRunner.startError'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [examId, flushOfflineQueue, syncServerClock, t]);

  // 1-second authoritative server countdown
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;
    const interval = window.setInterval(() => {
      setRemainingSeconds(computeRemaining());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [session, computeRemaining]);

  // 10-second periodic autosave & offline queue retry
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;
    const interval = window.setInterval(() => {
      const dirty = Array.from(dirtyQuestionIdsRef.current);
      if (dirty.length > 0) {
        dirty.forEach((qId) => void saveAnswerNow(qId));
      }
      if (navigator.onLine) {
        void flushOfflineQueue(session.attemptId);
      }
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [session, saveAnswerNow, flushOfflineQueue]);

  // Online / Offline resilience hooks
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      const cur = sessionRef.current;
      if (cur && cur.status === 'IN_PROGRESS') {
        void flushOfflineQueue(cur.attemptId);
        void logIncident('NETWORK_RECONNECTED', 'Browser connection restored');
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      void logIncident('NETWORK_OFFLINE', 'Browser lost network connectivity');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushOfflineQueue, logIncident]);

  // Anti-cheat proctoring hooks for OFFICIAL_PROCTORED exams
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS' || session.examMode !== 'OFFICIAL_PROCTORED') {
      return;
    }

    const onVisibility = () => {
      if (document.hidden) {
        void logIncident('TAB_SWITCH', 'Candidate switched browser tab');
      }
    };
    const onBlur = () => {
      void logIncident('FOCUS_LOSS', 'Exam window lost focus');
    };
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        void logIncident('FULLSCREEN_EXIT', 'Candidate exited Fullscreen Focus Mode');
      }
    };
    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      void logIncident('COPY_ATTEMPT', 'Blocked copy shortcut');
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      void logIncident('PASTE_ATTEMPT', 'Blocked paste shortcut');
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      void logIncident('CONTEXT_MENU', 'Blocked context menu');
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContextMenu);
    };
  }, [session, logIncident]);

  // STOMP WebSocket subscription for authoritative server time, announcements, and extra time
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS') return;
    const client = new EduFlowStompClient();
    client.connect();

    const unsubSession = client.subscribe(`/topic/exam.${session.examId}.session`, (msg) => {
      if (msg.type === 'SERVER_TIME_SYNC' && typeof msg.serverNowUtc === 'string') {
        syncServerClock(msg.serverNowUtc);
      } else if (msg.type === 'ANNOUNCEMENT' && msg.announcement && typeof msg.announcement === 'object') {
        const ann = msg.announcement as { message?: string };
        if (ann.message) setAnnouncement(ann.message);
      } else if (msg.type === 'SESSION_EXTRA_TIME_GRANTED' && typeof msg.extraMinutes === 'number') {
        deadlineEpochMs.current += msg.extraMinutes * 60 * 1000;
        setRemainingSeconds(computeRemaining());
        setAnnouncement(t('examRunner.extraTimeGranted', { min: msg.extraMinutes }));
      }
    });

    let unsubCandidate: (() => void) | null = null;
    if (user?.id) {
      unsubCandidate = client.subscribe(
        `/topic/exam.${session.examId}.candidate.${user.id}`,
        (msg) => {
          if (msg.type === 'EXTRA_TIME_GRANTED' && typeof msg.effectiveDeadlineAt === 'string') {
            deadlineEpochMs.current = Date.parse(msg.effectiveDeadlineAt);
            setRemainingSeconds(computeRemaining());
            setAnnouncement(
              t('examRunner.extraTimeGranted', { min: Number(msg.extraMinutes ?? 0) })
            );
          }
        }
      );
    }

    return () => {
      unsubSession();
      unsubCandidate?.();
      client.disconnect();
    };
  }, [session, user?.id, syncServerClock, computeRemaining, t]);

  const enterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } catch {
      // Browser may block programmatic fullscreen without gesture
    }
  };

  const handleAnswerChange = (
    questionId: string,
    payload: Record<string, unknown>,
    immediateSave: boolean
  ) => {
    setAnswers((prev) => {
      const next = { ...prev, [questionId]: payload };
      answersRef.current = next;
      return next;
    });
    dirtyQuestionIdsRef.current.add(questionId);
    if (immediateSave) {
      void saveAnswerNow(questionId);
    }
  };

  const handleSubmit = async () => {
    if (!session || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      // Push any remaining dirty answers or offline queue items first
      const dirty = Array.from(dirtyQuestionIdsRef.current);
      if (dirty.length > 0) {
        const batch = dirty.map((qId) => buildPayload(qId));
        await examApi.saveAnswersBatch(session.attemptId, batch);
        dirtyQuestionIdsRef.current.clear();
      }
      await flushOfflineQueue(session.attemptId);

      const finalized = await examApi.submitAttempt(session.attemptId);
      await offlineExamQueue.clearAttempt(session.attemptId);
      setPendingOfflineCount(0);
      setSession(finalized);
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('examRunner.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">
        {t('examRunner.loadingSession')}
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-rose-300">
          <p className="font-bold">{error}</p>
          <Link to="/exams" className="mt-4 inline-flex items-center gap-1.5 text-xs underline">
            <ArrowLeft className="h-4 w-4" />
            {t('examRunner.backToExams')}
          </Link>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const isCompleted = session.status !== 'IN_PROGRESS';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Distraction-Free Authoritative Exam Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              to="/exams"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('examRunner.exit')}
            </Link>
            <div>
              <h1 className="text-sm font-extrabold sm:text-base">{session.examTitle}</h1>
              <span className="text-[11px] text-slate-400">
                {session.examMode === 'OFFICIAL_PROCTORED'
                  ? t('examRunner.focusModeActive')
                  : t('exams.modePractice')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Offline / Sync Pill */}
            {!isOnline || pendingOfflineCount > 0 ? (
              <span
                data-testid="offline-queue-pill"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300"
              >
                <CloudOff className="h-3.5 w-3.5" />
                {t('examRunner.offlineQueued', { count: pendingOfflineCount })}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <CloudUpload className="h-3.5 w-3.5" />
                {lastSyncedAt ? t('examRunner.autosaved') : t('examRunner.readyToSave')}
              </span>
            )}

            {/* Fullscreen trigger for Official Proctored */}
            {!isCompleted && session.examMode === 'OFFICIAL_PROCTORED' && !isFullscreen && (
              <button
                type="button"
                onClick={() => void enterFullscreen()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/50 bg-indigo-600/20 px-3 py-1.5 text-xs font-bold text-indigo-200 hover:bg-indigo-600/40"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                {t('examRunner.enterFullscreen')}
              </button>
            )}

            {/* Authoritative Server Timer */}
            <div
              data-testid="server-countdown"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-sm font-extrabold ${
                remainingSeconds <= 300 && !isCompleted
                  ? 'border border-rose-500 bg-rose-500/20 text-rose-300'
                  : 'border border-slate-700 bg-slate-900 text-white'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatCountdown(remainingSeconds)}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
        {/* Live Proctor Announcement */}
        {announcement && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-500/50 bg-indigo-500/15 px-4 py-3 text-xs font-semibold text-indigo-200">
            <span className="inline-flex items-center gap-2">
              <Megaphone className="h-4 w-4 shrink-0" />
              {announcement}
            </span>
            <button
              type="button"
              onClick={() => setAnnouncement(null)}
              className="text-indigo-300 underline"
            >
              OK
            </button>
          </div>
        )}

        {/* Incident Warning */}
        {incidentBanner && !isCompleted && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {incidentBanner}
          </div>
        )}

        {/* Decrypted Subject Instructions */}
        {session.decryptedSubjectInstructions && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs text-slate-300">
            <span className="font-bold text-slate-100">{t('examRunner.instructionsLabel')}: </span>
            {session.decryptedSubjectInstructions}
          </div>
        )}

        {/* Completed Summary Banner */}
        {isCompleted && (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6 space-y-2">
            <div className="flex items-center gap-2 text-lg font-extrabold text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
              {t('examRunner.submittedTitle', { status: session.status })}
            </div>
            <p className="text-xs text-slate-300">
              {t('examRunner.gradingState')}: <strong>{session.gradingStatus}</strong>
            </p>
            {session.autoScore !== null && (
              <p className="text-sm font-bold text-white">
                {t('examRunner.autoScoreDisplay', {
                  score: session.autoScore,
                  max: session.maxScore,
                })}
              </p>
            )}
            {session.publishedFinalScore !== null && (
              <p className="text-sm font-bold text-emerald-300">
                {t('exams.publishedScore', {
                  score: session.publishedFinalScore,
                  max: session.maxScore,
                })}
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-bold text-rose-300">
            <AlertTriangle className="h-4 w-4" />
            {error}
          </div>
        )}

        {/* Questions List */}
        <div className="space-y-5">
          {session.questions.map((q) => (
            <QuestionCard
              key={q.questionId}
              question={q}
              value={answers[q.questionId] ?? {}}
              disabled={isCompleted}
              onChange={(payload, immediate) => handleAnswerChange(q.questionId, payload, immediate)}
            />
          ))}
        </div>

        {/* Submit Footer */}
        {!isCompleted && (
          <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-xs text-slate-400">
              {t('examRunner.answeredSummary', {
                answered: Object.keys(answers).length,
                total: session.questions.length,
              })}
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? t('examRunner.submitting') : t('examRunner.submitButton')}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

interface QuestionCardProps {
  question: CandidateQuestion;
  value: Record<string, unknown>;
  disabled: boolean;
  onChange: (payload: Record<string, unknown>, immediate: boolean) => void;
}

function QuestionCard({ question, value, disabled, onChange }: QuestionCardProps) {
  const { t } = useTranslation();

  const selectedSingle = typeof value.selectedOptionId === 'string' ? value.selectedOptionId : '';
  const selectedMulti = Array.isArray(value.selectedOptionIds)
    ? (value.selectedOptionIds as string[])
    : [];
  const textValue = typeof value.text === 'string' ? value.text : '';
  const codeValue = typeof value.code === 'string' ? value.code : '';
  const fileUrlValue = typeof value.fileUrl === 'string' ? value.fileUrl : '';
  const matchingPairs =
    value.pairs && typeof value.pairs === 'object'
      ? (value.pairs as Record<string, string>)
      : {};

  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-indigo-400">
          Q{question.displayOrder} · {question.topic} ({question.difficulty})
        </span>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-semibold text-slate-300">
          {question.points} pts · {question.questionType}
        </span>
      </div>

      <p className="text-sm font-medium leading-relaxed text-white">{question.prompt}</p>

      {(question.questionType === 'SINGLE_CHOICE' || question.questionType === 'TRUE_FALSE') && (
        <div className="space-y-2">
          {question.options.map((opt) => (
            <label
              key={opt.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                selectedSingle === opt.id
                  ? 'border-indigo-500 bg-indigo-500/15 text-white'
                  : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name={`q-${question.questionId}`}
                checked={selectedSingle === opt.id}
                disabled={disabled}
                onChange={() => onChange({ selectedOptionId: opt.id }, true)}
              />
              <span>{opt.text}</span>
            </label>
          ))}
        </div>
      )}

      {question.questionType === 'MULTIPLE_CHOICE' && (
        <div className="space-y-2">
          {question.options.map((opt) => {
            const checked = selectedMulti.includes(opt.id);
            return (
              <label
                key={opt.id}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                  checked
                    ? 'border-indigo-500 bg-indigo-500/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    const next = checked
                      ? selectedMulti.filter((id) => id !== opt.id)
                      : [...selectedMulti, opt.id];
                    onChange({ selectedOptionIds: next }, true);
                  }}
                />
                <span>{opt.text}</span>
              </label>
            );
          })}
        </div>
      )}

      {question.questionType === 'FILL_IN_BLANK' && (
        <input
          type="text"
          disabled={disabled}
          value={textValue}
          onChange={(e) => onChange({ text: e.target.value }, false)}
          placeholder={t('examRunner.fillBlankPlaceholder')}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
        />
      )}

      {question.questionType === 'MATCHING' && (
        <div className="space-y-2">
          {question.options.map((opt) => (
            <div key={opt.id} className="grid items-center gap-2 sm:grid-cols-2">
              <span className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200">
                {opt.id} — {opt.text}
              </span>
              <input
                type="text"
                disabled={disabled}
                value={matchingPairs[opt.id] ?? ''}
                onChange={(e) =>
                  onChange({ pairs: { ...matchingPairs, [opt.id]: e.target.value } }, false)
                }
                placeholder={t('examRunner.matchingPlaceholder')}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
          ))}
        </div>
      )}

      {question.questionType === 'FREE_TEXT' && (
        <textarea
          rows={4}
          disabled={disabled}
          value={textValue}
          onChange={(e) => onChange({ text: e.target.value }, false)}
          placeholder={t('examRunner.freeTextPlaceholder')}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-400 focus:outline-none"
        />
      )}

      {question.questionType === 'CODE' && (
        <textarea
          rows={6}
          disabled={disabled}
          value={codeValue}
          onChange={(e) => onChange({ code: e.target.value }, false)}
          placeholder="// Write your solution here..."
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-emerald-300 focus:border-indigo-400 focus:outline-none"
        />
      )}

      {question.questionType === 'FILE_UPLOAD' && (
        <input
          type="text"
          disabled={disabled}
          value={fileUrlValue}
          onChange={(e) => onChange({ fileUrl: e.target.value }, false)}
          placeholder={t('examRunner.fileUploadPlaceholder')}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white"
        />
      )}
    </article>
  );
}
