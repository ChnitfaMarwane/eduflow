import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Square,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { curriculumApi } from '../../services/curriculumApi';
import type { CourseSummary, StudentGroup } from '../../types/eduflow';
import { classroomApi } from './classroomApi';
import { JitsiRoomContainer } from './JitsiRoomContainer';
import type { AttendanceEntry, ClassroomStatus, VirtualClassroom } from './types';

type FilterTab = 'ALL' | ClassroomStatus;

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDateTime(iso: string | null, locale: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function ClassroomsPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { isGameSkin } = useThemeMode();
  const [searchParams, setSearchParams] = useSearchParams();

  const isStaff =
    user?.role === 'INSTRUCTOR' ||
    user?.role === 'PEDAGOGICAL_MANAGER' ||
    user?.role === 'ADMIN';

  const [classrooms, setClassrooms] = useState<VirtualClassroom[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<FilterTab>('ALL');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('');

  // Active embedded Jitsi room
  const [activeRoom, setActiveRoom] = useState<VirtualClassroom | null>(null);

  // Schedule form state (Staff)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formCourseId, setFormCourseId] = useState('');
  const [formGroupId, setFormGroupId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formStart, setFormStart] = useState(() => {
    const d = new Date(Date.now() + 15 * 60 * 1000);
    return toLocalDateTimeInputValue(d);
  });
  const [formEnd, setFormEnd] = useState(() => {
    const d = new Date(Date.now() + 75 * 60 * 1000);
    return toLocalDateTimeInputValue(d);
  });
  const [formJitsiDomain, setFormJitsiDomain] = useState('meet.jit.si');

  // Attendance drawer/modal state (Staff)
  const [attendanceClassroom, setAttendanceClassroom] = useState<VirtualClassroom | null>(null);
  const [attendanceEntries, setAttendanceEntries] = useState<AttendanceEntry[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);

  // Per-row action state
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const list = await classroomApi.listClassrooms(
        selectedCourseFilter ? { courseId: selectedCourseFilter } : undefined
      );
      setClassrooms(list);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('classroom.loadError', 'Failed to load virtual classrooms.'));
    } finally {
      setLoading(false);
    }
  }, [selectedCourseFilter, t]);

  useEffect(() => {
    void loadClassrooms();
  }, [loadClassrooms]);

  useEffect(() => {
    curriculumApi
      .listCourses(isStaff)
      .then((list) => {
        setCourses(list);
        if (list.length > 0 && !formCourseId) {
          setFormCourseId(list[0].id);
        }
      })
      .catch(() => {
        // Non-blocking
      });

    if (isStaff) {
      curriculumApi
        .listGroups()
        .then(setGroups)
        .catch(() => {
          // Non-blocking
        });
    }
  }, [isStaff, formCourseId]);

  // Auto-join from query param (?join=<id>) if navigated from LiveClassesWidget
  useEffect(() => {
    const joinId = searchParams.get('join');
    if (!joinId || classrooms.length === 0) return;
    const match = classrooms.find((c) => c.id === joinId);
    if (match && match.status !== 'ENDED') {
      setActiveRoom(match);
      const next = new URLSearchParams(searchParams);
      next.delete('join');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, classrooms, setSearchParams]);

  const filteredClassrooms = useMemo(() => {
    if (filterTab === 'ALL') return classrooms;
    return classrooms.filter((c) => c.status === filterTab);
  }, [classrooms, filterTab]);

  const counts = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let ended = 0;
    for (const c of classrooms) {
      if (c.status === 'LIVE') live += 1;
      else if (c.status === 'SCHEDULED') scheduled += 1;
      else ended += 1;
    }
    return { all: classrooms.length, live, scheduled, ended };
  }, [classrooms]);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formCourseId || !formTitle.trim() || !formStart) return;
    setCreating(true);
    setError(null);
    try {
      const created = await classroomApi.createClassroom({
        courseId: formCourseId,
        groupId: formGroupId || null,
        title: formTitle.trim(),
        description: formDescription.trim() || null,
        scheduledStart: new Date(formStart).toISOString(),
        scheduledEnd: formEnd ? new Date(formEnd).toISOString() : null,
        jitsiDomain: formJitsiDomain.trim() || 'meet.jit.si',
      });
      setClassrooms((prev) => [created, ...prev]);
      setFormTitle('');
      setFormDescription('');
      setShowCreateForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('classroom.createError', 'Could not schedule class.'));
    } finally {
      setCreating(false);
    }
  };

  const handleStartClass = async (classroom: VirtualClassroom, openImmediately = false) => {
    setBusyId(classroom.id);
    setError(null);
    try {
      const updated = await classroomApi.startClassroom(classroom.id);
      setClassrooms((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      if (openImmediately) {
        setActiveRoom(updated);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('classroom.startError', 'Could not start class.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleEndClass = async (classroomId: string) => {
    setBusyId(classroomId);
    setError(null);
    try {
      const updated = await classroomApi.endClassroom(classroomId);
      setClassrooms((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      if (activeRoom?.id === updated.id) {
        setActiveRoom(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('classroom.endError', 'Could not end class.'));
    } finally {
      setBusyId(null);
    }
  };

  const openAttendanceSheet = async (classroom: VirtualClassroom) => {
    setAttendanceClassroom(classroom);
    setAttendanceLoading(true);
    try {
      const entries = await classroomApi.getAttendance(classroom.id);
      setAttendanceEntries(entries);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('classroom.attendanceLoadError', 'Could not load attendance.'));
    } finally {
      setAttendanceLoading(false);
    }
  };

  const canManageClassroom = (classroom: VirtualClassroom) => {
    if (!user) return false;
    if (user.role === 'ADMIN' || user.role === 'PEDAGOGICAL_MANAGER') return true;
    return user.role === 'INSTRUCTOR' && classroom.hostInstructorId === user.id;
  };

  const inputClass = isGameSkin
    ? 'w-full rounded-xl border-2 border-sky-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none'
    : 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0056D2] focus:outline-none';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                isGameSkin
                  ? 'bg-gradient-to-br from-sky-400 to-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : 'bg-[#0056D2] text-white'
              }`}
            >
              <Video className="h-5 w-5" />
            </div>
            <div>
              <h1
                className={`text-2xl font-bold text-slate-900 ${
                  isGameSkin ? 'font-display' : 'font-sans'
                }`}
              >
                {t('classroom.pageTitle', 'Virtual Classrooms')}
              </h1>
              <p className="text-sm text-slate-600">
                {isStaff
                  ? t(
                      'classroom.staffSubtitle',
                      'Schedule live Jitsi Meet sessions, host classes, and track learner attendance.'
                    )
                  : t(
                      'classroom.learnerSubtitle',
                      'Join live sessions and review your upcoming virtual classes.'
                    )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <GameButton
            variant="ghost"
            size="sm"
            onClick={() => void loadClassrooms()}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {t('classroom.refresh', 'Refresh')}
          </GameButton>

          {isStaff && (
            <GameButton
              variant="play"
              size="sm"
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              {showCreateForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showCreateForm
                ? t('classroom.closeForm', 'Close')
                : t('classroom.scheduleNew', 'Schedule Live Class')}
            </GameButton>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Active Embedded Jitsi Room */}
      {activeRoom && (
        <JitsiRoomContainer
          classroom={activeRoom}
          userDisplayName={user?.fullName}
          isHost={canManageClassroom(activeRoom)}
          onEndClass={handleEndClass}
          onLeave={() => {
            setActiveRoom(null);
            void loadClassrooms();
          }}
        />
      )}

      {/* Staff Schedule Form */}
      {isStaff && showCreateForm && (
        <GameCard variant={isGameSkin ? 'command' : 'default'} className="p-5">
          <h2
            className={`text-lg font-bold text-slate-900 mb-4 ${
              isGameSkin ? 'font-display' : 'font-sans'
            }`}
          >
            {t('classroom.createFormTitle', 'Schedule a Virtual Classroom')}
          </h2>

          <form onSubmit={(e) => void handleCreateSubmit(e)} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('classroom.fieldCourse', 'Course')} *
              </label>
              <select
                required
                value={formCourseId}
                onChange={(e) => setFormCourseId(e.target.value)}
                className={inputClass}
              >
                <option value="" disabled>
                  {t('classroom.selectCourse', 'Select a course...')}
                </option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.code} — {course.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('classroom.fieldGroup', 'Student Group (Optional)')}
              </label>
              <select
                value={formGroupId}
                onChange={(e) => setFormGroupId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t('classroom.allEnrolled', 'All enrolled learners')}</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.code} — {group.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('classroom.fieldTitle', 'Session Title')} *
              </label>
              <input
                type="text"
                required
                maxLength={255}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={t('classroom.titlePlaceholder', 'e.g. Week 4 Live Lecture & Q&A')}
                className={inputClass}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('classroom.fieldDescription', 'Description')}
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder={t('classroom.descriptionPlaceholder', 'Topics covered, preparation notes...')}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('classroom.fieldStart', 'Scheduled Start')} *
              </label>
              <input
                type="datetime-local"
                required
                value={formStart}
                onChange={(e) => setFormStart(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('classroom.fieldEnd', 'Scheduled End')}
              </label>
              <input
                type="datetime-local"
                value={formEnd}
                onChange={(e) => setFormEnd(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('classroom.fieldJitsiDomain', 'Jitsi Domain')}
              </label>
              <input
                type="text"
                value={formJitsiDomain}
                onChange={(e) => setFormJitsiDomain(e.target.value)}
                placeholder="meet.jit.si"
                className={inputClass}
              />
            </div>

            <div className="flex items-end justify-end gap-2">
              <GameButton
                type="button"
                variant="ghost"
                onClick={() => setShowCreateForm(false)}
              >
                {t('classroom.cancel', 'Cancel')}
              </GameButton>
              <GameButton type="submit" variant="play" disabled={creating}>
                {creating
                  ? t('classroom.creating', 'Scheduling...')
                  : t('classroom.createSubmit', 'Create Session')}
              </GameButton>
            </div>
          </form>
        </GameCard>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'ALL', label: t('classroom.filterAll', 'All'), count: counts.all },
              { key: 'LIVE', label: t('classroom.filterLive', 'Live Now'), count: counts.live },
              { key: 'SCHEDULED', label: t('classroom.filterUpcoming', 'Upcoming'), count: counts.scheduled },
              { key: 'ENDED', label: t('classroom.filterEnded', 'Ended'), count: counts.ended },
            ] as const
          ).map((tab) => {
            const active = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  isGameSkin ? 'rounded-2xl border-2' : 'rounded-lg border'
                } ${
                  active
                    ? isGameSkin
                      ? 'bg-sky-500 text-white border-sky-700 shadow-sm'
                      : 'bg-[#0056D2] text-white border-[#0056D2]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.key === 'LIVE' && (
                  <Radio className={`h-3 w-3 ${active ? 'text-white' : 'text-rose-500'} animate-pulse`} />
                )}
                {tab.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <select
          aria-label={t('classroom.filterByCourse', 'Filter by course')}
          value={selectedCourseFilter}
          onChange={(e) => setSelectedCourseFilter(e.target.value)}
          className={`w-full sm:w-56 ${inputClass}`}
        >
          <option value="">{t('classroom.allCourses', 'All courses')}</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.code} — {course.title}
            </option>
          ))}
        </select>
      </div>

      {/* Classroom Cards List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filteredClassrooms.length === 0 ? (
        <GameCard className="p-10 text-center">
          <Calendar className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            {t('classroom.emptyTitle', 'No virtual classrooms found')}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {isStaff
              ? t('classroom.emptyStaffHint', 'Click "Schedule Live Class" above to create your first session.')
              : t('classroom.emptyLearnerHint', 'Check back soon for live sessions from your instructors.')}
          </p>
        </GameCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredClassrooms.map((classroom) => {
            const isLive = classroom.status === 'LIVE';
            const isScheduled = classroom.status === 'SCHEDULED';
            const isEnded = classroom.status === 'ENDED';
            const manageable = canManageClassroom(classroom);
            const isRowBusy = busyId === classroom.id;

            return (
              <GameCard
                key={classroom.id}
                variant={isLive ? 'quest' : 'default'}
                className="p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isLive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                          <Radio className="h-3 w-3 animate-pulse" />
                          {t('classroom.statusLive', 'Live')}
                        </span>
                      )}
                      {isScheduled && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-800">
                          <CalendarClock className="h-3 w-3" />
                          {t('classroom.statusScheduled', 'Upcoming')}
                        </span>
                      )}
                      {isEnded && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                          <CheckCircle2 className="h-3 w-3" />
                          {t('classroom.statusEnded', 'Ended')}
                        </span>
                      )}
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {classroom.courseCode}
                      </span>
                      {classroom.groupName && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                          {classroom.groupName}
                        </span>
                      )}
                    </div>

                    {isLive && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <Users className="h-3.5 w-3.5" />
                        {classroom.activeParticipantsCount}
                      </span>
                    )}
                  </div>

                  <h3
                    className={`text-lg font-bold text-slate-900 ${
                      isGameSkin ? 'font-display' : 'font-sans'
                    }`}
                  >
                    {classroom.title}
                  </h3>

                  {classroom.description && (
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {classroom.description}
                    </p>
                  )}

                  <div className="pt-1 space-y-1 text-xs text-slate-500">
                    <p>
                      <strong className="text-slate-700">{t('classroom.hostLabel', 'Host')}:</strong>{' '}
                      {classroom.hostInstructorName} · {classroom.courseTitle}
                    </p>
                    <p>
                      <strong className="text-slate-700">{t('classroom.scheduleLabel', 'Scheduled')}:</strong>{' '}
                      {formatDateTime(classroom.scheduledStart, i18n.language)}
                      {classroom.scheduledEnd
                        ? ` → ${formatDateTime(classroom.scheduledEnd, i18n.language)}`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  {isLive && (
                    <GameButton
                      variant="play"
                      size="sm"
                      onClick={() => setActiveRoom(classroom)}
                    >
                      <Video className="h-3.5 w-3.5" />
                      {manageable
                        ? t('classroom.joinAsHost', 'Join as Host')
                        : t('classroom.joinLiveRoom', 'Join Live Room')}
                    </GameButton>
                  )}

                  {isScheduled && manageable && (
                    <GameButton
                      variant="nav"
                      size="sm"
                      disabled={isRowBusy}
                      onClick={() => void handleStartClass(classroom, true)}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {t('classroom.startClass', 'Start Live Class')}
                    </GameButton>
                  )}

                  {isLive && manageable && (
                    <GameButton
                      variant="danger"
                      size="sm"
                      disabled={isRowBusy}
                      onClick={() => void handleEndClass(classroom.id)}
                    >
                      <Square className="h-3.5 w-3.5" />
                      {t('classroom.endClass', 'End Class')}
                    </GameButton>
                  )}

                  {isStaff && (
                    <GameButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void openAttendanceSheet(classroom)}
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      {t('classroom.viewAttendance', 'Attendance')}
                    </GameButton>
                  )}
                </div>
              </GameCard>
            );
          })}
        </div>
      )}

      {/* Attendance Sheet Modal (Staff) */}
      {attendanceClassroom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <GameCard className="w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h2
                  className={`text-lg font-bold text-slate-900 ${
                    isGameSkin ? 'font-display' : 'font-sans'
                  }`}
                >
                  {t('classroom.attendanceSheetTitle', 'Attendance Sheet')}
                </h2>
                <p className="text-xs text-slate-600">
                  {attendanceClassroom.courseCode} · {attendanceClassroom.title}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <GameButton
                  variant="ghost"
                  size="sm"
                  onClick={() => void openAttendanceSheet(attendanceClassroom)}
                  disabled={attendanceLoading}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${attendanceLoading ? 'animate-spin' : ''}`} />
                  {t('classroom.refresh', 'Refresh')}
                </GameButton>
                <button
                  type="button"
                  onClick={() => setAttendanceClassroom(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70"
                  aria-label={t('classroom.close', 'Close')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-5">
              {attendanceLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : attendanceEntries.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  {t('classroom.noAttendanceYet', 'No learners have joined this session yet.')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                        <th className="py-2 pr-3">{t('classroom.colLearner', 'Learner')}</th>
                        <th className="py-2 px-3">{t('classroom.colJoined', 'Joined')}</th>
                        <th className="py-2 px-3">{t('classroom.colLeft', 'Left')}</th>
                        <th className="py-2 pl-3 text-right">{t('classroom.colDuration', 'Duration')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attendanceEntries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-slate-900">{entry.learnerName}</p>
                            <p className="text-xs text-slate-500">{entry.learnerEmail}</p>
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-700">
                            {formatDateTime(entry.joinedAt, i18n.language)}
                          </td>
                          <td className="py-2.5 px-3 text-xs">
                            {entry.leftAt ? (
                              <span className="text-slate-700">
                                {formatDateTime(entry.leftAt, i18n.language)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                <Radio className="h-2.5 w-2.5 animate-pulse" />
                                {t('classroom.inRoomNow', 'In room')}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono text-xs font-semibold text-slate-800">
                            {formatDuration(entry.durationSeconds)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </GameCard>
        </div>
      )}
    </div>
  );
}
