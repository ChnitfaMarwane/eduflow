import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CalendarClock, Radio, Users, Video } from 'lucide-react';
import { useThemeMode } from '../../context/ThemeModeContext';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { classroomApi } from './classroomApi';
import type { VirtualClassroom } from './types';

export interface LiveClassesWidgetProps {
  maxItems?: number;
  onJoinClassroom?: (classroom: VirtualClassroom) => void;
  onViewAll?: () => void;
  className?: string;
}

function formatShortDateTime(iso: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function LiveClassesWidget({
  maxItems = 4,
  onJoinClassroom,
  onViewAll,
  className = '',
}: LiveClassesWidgetProps) {
  const { t, i18n } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const navigate = useNavigate();

  const [classrooms, setClassrooms] = useState<VirtualClassroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    classroomApi
      .listClassrooms()
      .then((list) => {
        if (!active) return;
        const upcomingOrLive = list
          .filter((c) => c.status === 'LIVE' || c.status === 'SCHEDULED')
          .slice(0, maxItems);
        setClassrooms(upcomingOrLive);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load classes');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [maxItems]);

  const handleJoin = (classroom: VirtualClassroom) => {
    if (onJoinClassroom) {
      onJoinClassroom(classroom);
    } else {
      navigate(`/classrooms?join=${classroom.id}`);
    }
  };

  const handleViewAll = () => {
    if (onViewAll) {
      onViewAll();
    } else {
      navigate('/classrooms');
    }
  };

  const liveCount = classrooms.filter((c) => c.status === 'LIVE').length;

  return (
    <GameCard
      variant={isGameSkin ? 'quest' : 'default'}
      className={`p-4 sm:p-5 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              isGameSkin
                ? 'bg-gradient-to-br from-rose-400 to-orange-500 text-white shadow-sm'
                : 'bg-blue-50 text-[#0056D2]'
            }`}
          >
            <Video className="h-4 w-4" />
          </div>
          <div>
            <h3
              className={`text-sm sm:text-base font-bold text-slate-900 ${
                isGameSkin ? 'font-display' : 'font-sans'
              }`}
            >
              {t('classroom.widgetTitle', 'Live & Upcoming Classes')}
            </h3>
            {liveCount > 0 && (
              <p className="text-xs font-semibold text-rose-600 flex items-center gap-1">
                <Radio className="h-3 w-3 animate-pulse" />
                {t('classroom.liveCountBadge', '{{count}} live right now', { count: liveCount })}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleViewAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 transition-colors"
        >
          {t('classroom.viewAll', 'View all')}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-14 rounded-xl bg-slate-100/80 animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <p className="text-xs text-rose-600 py-2">{error}</p>
      ) : classrooms.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-4 py-5 text-center">
          <CalendarClock className="mx-auto h-6 w-6 text-slate-400 mb-1.5" />
          <p className="text-xs font-medium text-slate-600">
            {t('classroom.noUpcomingClasses', 'No live or upcoming virtual classes scheduled.')}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {classrooms.map((c) => {
            const isLive = c.status === 'LIVE';
            return (
              <li
                key={c.id}
                className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3 transition-colors ${
                  isGameSkin
                    ? isLive
                      ? 'rounded-2xl bg-rose-50/90 border-2 border-rose-200'
                      : 'rounded-2xl bg-white/90 border-2 border-amber-200/80'
                    : isLive
                      ? 'rounded-lg bg-rose-50/60 border border-rose-200'
                      : 'rounded-lg bg-slate-50/70 border border-slate-200'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        <Radio className="h-2.5 w-2.5 animate-pulse" />
                        {t('classroom.statusLive', 'Live')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-800">
                        <CalendarClock className="h-2.5 w-2.5" />
                        {t('classroom.statusScheduled', 'Upcoming')}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-slate-500">
                      {c.courseCode}
                    </span>
                    {isLive && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                        <Users className="h-3 w-3" />
                        {c.activeParticipantsCount}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm font-bold text-slate-900">
                    {c.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatShortDateTime(c.scheduledStart, i18n.language)} · {c.hostInstructorName}
                  </p>
                </div>

                <GameButton
                  variant={isLive ? 'play' : 'ghost'}
                  size="sm"
                  onClick={() => handleJoin(c)}
                  className="shrink-0"
                >
                  <Video className="h-3.5 w-3.5" />
                  {isLive
                    ? t('classroom.joinLive', 'Join Live')
                    : t('classroom.openRoom', 'Details')}
                </GameButton>
              </li>
            );
          })}
        </ul>
      )}
    </GameCard>
  );
}
