import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertOctagon,
  ArrowLeft,
  Clock,
  Megaphone,
  Plus,
  Radar,
  RefreshCw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { examApi } from '../services/examApi';
import { EduFlowStompClient } from '../services/stompClient';
import type { ProctorRoomSnapshot, RiskLevel } from '../types/exam';

function riskPillClass(level: RiskLevel): string {
  if (level === 'RED') {
    return 'rounded-full border border-rose-500/60 bg-rose-500/20 px-2.5 py-0.5 text-xs font-extrabold text-rose-400';
  }
  if (level === 'AMBER') {
    return 'rounded-full border border-amber-500/60 bg-amber-500/20 px-2.5 py-0.5 text-xs font-extrabold text-amber-400';
  }
  return 'rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-extrabold text-emerald-400';
}

export function ProctorRoomPage() {
  const { examId } = useParams<{ examId: string }>();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameMode } = useThemeMode();

  const [snapshot, setSnapshot] = useState<ProctorRoomSnapshot | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [sessionExtraMin, setSessionExtraMin] = useState(5);
  const [extraReason, setExtraReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canGrantTime =
    user?.role === 'PROCTOR' || user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';

  const loadSnapshot = useCallback(async () => {
    if (!examId) return;
    setError(null);
    try {
      const data = await examApi.getProctorRoom(examId);
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('proctor.loadError'));
    }
  }, [examId, t]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  // Live WebSocket STOMP updates from /topic/proctor.{examId}
  useEffect(() => {
    if (!examId) return;
    const client = new EduFlowStompClient(setWsConnected);
    client.connect();

    const unsub = client.subscribe(`/topic/proctor.${examId}`, () => {
      void loadSnapshot();
    });

    const poll = window.setInterval(() => {
      void loadSnapshot();
    }, 15_000);

    return () => {
      unsub();
      client.disconnect();
      window.clearInterval(poll);
    };
  }, [examId, loadSnapshot]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examId || !announcementText.trim()) return;
    try {
      await examApi.sendAnnouncement(examId, announcementText.trim());
      setAnnouncementText('');
      setToast(t('proctor.announcementSent'));
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('proctor.actionError'));
    }
  };

  const handleGrantExtra = async (attemptId?: string, minutes = sessionExtraMin) => {
    if (!examId) return;
    try {
      const res = await examApi.grantExtraTime(
        examId,
        minutes,
        attemptId,
        extraReason || t('proctor.defaultExtraReason')
      );
      setToast(
        t('proctor.extraTimeGranted', {
          minutes: res.extraMinutes,
          count: res.affectedCandidates,
        })
      );
      setExtraReason('');
      await loadSnapshot();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('proctor.actionError'));
    }
  };

  const cardClass = isGameMode
    ? 'rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl'
    : 'rounded-xl border-2 border-slate-900 bg-white p-5';

  const inputClass = isGameMode
    ? 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none'
    : 'w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-xs text-slate-950';

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/exams" className="inline-flex items-center gap-1 text-xs opacity-75 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('proctor.backToExams')}
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Radar className="h-6 w-6 text-amber-400" />
            {t('proctor.roomTitle')}
          </h1>
          {snapshot && <p className="text-sm opacity-75">{snapshot.examTitle}</p>}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={
              wsConnected
                ? 'inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-400'
                : 'inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-400'
            }
          >
            {wsConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {wsConnected ? t('proctor.wsLive') : t('proctor.wsPolling')}
          </span>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-indigo-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('proctor.refresh')}
          </button>
        </div>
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

      {/* KPI Strip */}
      {snapshot && (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className={cardClass}>
            <p className="text-xs opacity-70">{t('proctor.kpiTotal')}</p>
            <p className="mt-1 text-2xl font-extrabold">{snapshot.totalCandidates}</p>
          </div>
          <div className={cardClass}>
            <p className="text-xs opacity-70">{t('proctor.kpiActive')}</p>
            <p className="mt-1 text-2xl font-extrabold text-indigo-400">{snapshot.activeCandidates}</p>
          </div>
          <div className={cardClass}>
            <p className="text-xs opacity-70">{t('proctor.kpiRed')}</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-400">{snapshot.redAlertsCount}</p>
          </div>
          <div className={cardClass}>
            <p className="text-xs opacity-70">{t('proctor.kpiAmber')}</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-400">{snapshot.amberAlertsCount}</p>
          </div>
        </section>
      )}

      {/* Risk Radar Table */}
      <section className={cardClass}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Activity className="h-4 w-4 text-indigo-400" />
            {t('proctor.radarTableTitle')}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/60 opacity-70">
              <tr>
                <th className="pb-2 pr-3">{t('proctor.colCandidate')}</th>
                <th className="pb-2 pr-3">{t('proctor.colStatus')}</th>
                <th className="pb-2 pr-3">{t('proctor.colProgress')}</th>
                <th className="pb-2 pr-3">{t('proctor.colIncidents')}</th>
                <th className="pb-2 pr-3">{t('proctor.colTiming')}</th>
                <th className="pb-2 pr-3">{t('proctor.colSimilarity')}</th>
                <th className="pb-2 pr-3">{t('proctor.colRisk')}</th>
                {canGrantTime && <th className="pb-2">{t('proctor.colActions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {snapshot?.candidates.map((c) => (
                <tr key={c.attemptId} className="hover:bg-slate-800/20">
                  <td className="py-3 pr-3">
                    <div className="font-bold">{c.learnerName}</div>
                    <div className="text-[11px] opacity-65">{c.learnerEmail}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="font-semibold">{c.status}</span>
                    {c.status === 'IN_PROGRESS' && (
                      <div className="text-[11px] opacity-70">
                        {Math.ceil(c.remainingSeconds / 60)}m left
                      </div>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    {c.answeredCount} / {c.totalQuestions}
                  </td>
                  <td className="py-3 pr-3">
                    <span className={c.highSeverityIncidents > 0 ? 'font-bold text-rose-400' : ''}>
                      {c.incidentCount} ({c.highSeverityIncidents} HIGH)
                    </span>
                  </td>
                  <td className="py-3 pr-3">
                    {c.abnormalTimingCount > 0 ? (
                      <span className="font-bold text-amber-400">{c.abnormalTimingCount} fast</span>
                    ) : (
                      <span className="opacity-65">Normal</span>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={
                        c.maxSimilarityScore >= 0.65
                          ? 'font-bold text-rose-400'
                          : c.maxSimilarityScore >= 0.45
                            ? 'font-bold text-amber-400'
                            : 'opacity-70'
                      }
                    >
                      {Math.round(c.maxSimilarityScore * 100)}%
                    </span>
                    {c.mostSimilarLearnerName && c.maxSimilarityScore > 0.25 && (
                      <div className="text-[10px] opacity-65">vs {c.mostSimilarLearnerName}</div>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <span className={riskPillClass(c.riskLevel)}>
                      {c.riskLevel} ({c.riskScore})
                    </span>
                  </td>
                  {canGrantTime && (
                    <td className="py-3">
                      {c.status === 'IN_PROGRESS' && (
                        <button
                          type="button"
                          onClick={() => void handleGrantExtra(c.attemptId, 5)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-bold text-indigo-300 hover:bg-indigo-500/30"
                        >
                          <Plus className="h-3 w-3" />
                          +5 min
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {snapshot && snapshot.candidates.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 text-center opacity-70">
                    {t('proctor.noCandidates')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Grid: Broadcast + Extra Time + Incident Feed */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className={`${cardClass} space-y-5`}>
          <form onSubmit={handleBroadcast} className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Megaphone className="h-4 w-4 text-indigo-400" />
              {t('proctor.broadcastTitle')}
            </h3>
            <textarea
              rows={2}
              className={inputClass}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder={t('proctor.broadcastPlaceholder')}
              required
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
            >
              {t('proctor.broadcastButton')}
            </button>
          </form>

          {canGrantTime && (
            <div className="space-y-3 border-t border-slate-800/50 pt-4">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <Clock className="h-4 w-4 text-amber-400" />
                {t('proctor.sessionExtraTitle')}
              </h3>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="number"
                  min={1}
                  className={inputClass}
                  value={sessionExtraMin}
                  onChange={(e) => setSessionExtraMin(Number(e.target.value))}
                />
                <input
                  type="text"
                  className={`${inputClass} sm:col-span-2`}
                  value={extraReason}
                  onChange={(e) => setExtraReason(e.target.value)}
                  placeholder={t('proctor.extraReasonPlaceholder')}
                />
              </div>
              <button
                type="button"
                onClick={() => void handleGrantExtra(undefined, sessionExtraMin)}
                className="rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-400 hover:bg-amber-500/25"
              >
                {t('proctor.grantSessionTimeButton', { min: sessionExtraMin })}
              </button>
            </div>
          )}
        </div>

        {/* Live Incident Feed */}
        <div className={`${cardClass} space-y-3`}>
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            {t('proctor.incidentFeedTitle')}
          </h3>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {snapshot?.recentIncidents.map((inc) => (
              <div
                key={inc.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-slate-800/60 bg-slate-950/40 p-2.5 text-xs"
              >
                <div>
                  <span className="font-bold">{inc.learnerName}</span>{' '}
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px]">
                    {inc.incidentType}
                  </span>
                  {inc.details && <p className="mt-1 opacity-75">{inc.details}</p>}
                </div>
                <span
                  className={
                    inc.severity === 'HIGH'
                      ? 'inline-flex items-center gap-1 font-bold text-rose-400'
                      : inc.severity === 'MEDIUM'
                        ? 'font-bold text-amber-400'
                        : 'opacity-70'
                  }
                >
                  {inc.severity === 'HIGH' && <AlertOctagon className="h-3.5 w-3.5" />}
                  {inc.severity}
                </span>
              </div>
            ))}
            {snapshot && snapshot.recentIncidents.length === 0 && (
              <p className="text-xs opacity-70">{t('proctor.noIncidents')}</p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
