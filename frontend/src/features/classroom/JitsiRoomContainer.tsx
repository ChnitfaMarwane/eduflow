import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, LogOut, Radio, ShieldCheck, Video } from 'lucide-react';
import { useThemeMode } from '../../context/ThemeModeContext';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { classroomApi } from './classroomApi';
import type { VirtualClassroom } from './types';

export interface JitsiRoomContainerProps {
  classroom: VirtualClassroom;
  onLeave: () => void;
  userDisplayName?: string;
  isHost?: boolean;
  onEndClass?: (classroomId: string) => Promise<void> | void;
}

export function JitsiRoomContainer({
  classroom,
  onLeave,
  userDisplayName,
  isHost = false,
  onEndClass,
}: JitsiRoomContainerProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const [attendanceTracked, setAttendanceTracked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [ending, setEnding] = useState(false);
  const hasLeftRef = useRef(false);

  const sanitizedDomain = useMemo(() => {
    const raw = (classroom.jitsiDomain || 'meet.jit.si').trim();
    return raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '') || 'meet.jit.si';
  }, [classroom.jitsiDomain]);

  const externalRoomUrl = useMemo(
    () => `https://${sanitizedDomain}/${encodeURIComponent(classroom.roomSlug)}`,
    [sanitizedDomain, classroom.roomSlug]
  );

  const iframeUrl = useMemo(() => {
    const params: string[] = [
      'config.prejoinPageEnabled=false',
      'config.disableDeepLinking=true',
    ];
    if (userDisplayName && userDisplayName.trim().length > 0) {
      params.push(`userInfo.displayName="${encodeURIComponent(userDisplayName.trim())}"`);
    }
    return `${externalRoomUrl}#${params.join('&')}`;
  }, [externalRoomUrl, userDisplayName]);

  const sendLeavePing = useCallback(async () => {
    if (hasLeftRef.current) return;
    hasLeftRef.current = true;
    try {
      await classroomApi.leaveAttendance(classroom.id);
    } catch {
      // Ignore network/already-closed errors on leave
    }
  }, [classroom.id]);

  useEffect(() => {
    hasLeftRef.current = false;
    let mounted = true;

    classroomApi
      .joinAttendance(classroom.id)
      .then(() => {
        if (mounted) setAttendanceTracked(true);
      })
      .catch(() => {
        // Attendance ping failure should not block the live video room
      });

    const handleBeforeUnload = () => {
      void sendLeavePing();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      mounted = false;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      void sendLeavePing();
    };
  }, [classroom.id, sendLeavePing]);

  const handleLeaveClick = async () => {
    setLeaving(true);
    await sendLeavePing();
    setLeaving(false);
    onLeave();
  };

  const handleEndClick = async () => {
    if (!onEndClass) return;
    setEnding(true);
    try {
      await sendLeavePing();
      await onEndClass(classroom.id);
      onLeave();
    } finally {
      setEnding(false);
    }
  };

  return (
    <GameCard
      variant={isGameSkin ? 'command' : 'default'}
      className="overflow-hidden"
    >
      {/* Room Header Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b ${
          isGameSkin
            ? 'bg-gradient-to-r from-indigo-50 via-sky-50 to-white border-indigo-200'
            : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isGameSkin
                ? 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm'
                : 'bg-rose-600 text-white'
            }`}
          >
            <Video className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                <Radio className="h-3 w-3 animate-pulse" />
                {t('classroom.statusLive', 'Live')}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {classroom.courseCode}
              </span>
              {attendanceTracked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="h-3 w-3" />
                  {t('classroom.attendanceRecorded', 'Attendance active')}
                </span>
              )}
            </div>
            <h2
              className={`truncate text-base sm:text-lg font-bold text-slate-900 ${
                isGameSkin ? 'font-display' : 'font-sans'
              }`}
            >
              {classroom.title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <a
            href={externalRoomUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors ${
              isGameSkin
                ? 'rounded-xl bg-white text-slate-700 border-2 border-sky-200 hover:bg-sky-50'
                : 'rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t('classroom.openInNewTab', 'Open in new tab')}
          </a>

          {isHost && onEndClass && classroom.status === 'LIVE' && (
            <GameButton
              variant="danger"
              size="sm"
              disabled={ending}
              onClick={() => void handleEndClick()}
            >
              {ending
                ? t('classroom.ending', 'Ending...')
                : t('classroom.endClass', 'End Class')}
            </GameButton>
          )}

          <GameButton
            variant="ghost"
            size="sm"
            disabled={leaving}
            onClick={() => void handleLeaveClick()}
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('classroom.leaveRoom', 'Leave Room')}
          </GameButton>
        </div>
      </div>

      {/* Responsive Jitsi Meet Iframe */}
      <div className="relative w-full bg-slate-950 aspect-[16/10] sm:aspect-video min-h-[420px] max-h-[75vh]">
        <iframe
          src={iframeUrl}
          title={classroom.title}
          allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>

      {/* Footer helper */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-slate-500 bg-white border-t border-slate-100">
        <span>
          {t('classroom.roomSlugLabel', 'Room')}:{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
            {classroom.roomSlug}
          </code>
        </span>
        <span>
          {t(
            'classroom.jitsiFallbackHint',
            'Having camera or audio trouble? Use "Open in new tab" above.'
          )}
        </span>
      </div>
    </GameCard>
  );
}
