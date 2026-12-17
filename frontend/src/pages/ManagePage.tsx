import { BookCheck, FileSpreadsheet, Gamepad2, Shield, Upload, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { ApiError } from '../services/apiClient';
import { curriculumApi } from '../services/curriculumApi';
import type {
  BulkCsvEnrollmentResult,
  CourseSummary,
  CurriculumSummary,
  GroupMembersDetail,
  StudentGroup,
} from '../types/eduflow';

export function ManagePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameMode } = useThemeMode();

  const [curricula, setCurricula] = useState<CurriculumSummary[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [selectedRoster, setSelectedRoster] = useState<GroupMembersDetail | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Course state
  const [code, setCode] = useState('');
  const [stableKey, setStableKey] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('en');
  const [accessCode, setAccessCode] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('');
  const [enableGame, setEnableGame] = useState(true);

  // CSV Import state
  const [csvCourseId, setCsvCourseId] = useState('');
  const [csvGroupId, setCsvGroupId] = useState('');
  const [csvContent, setCsvContent] = useState(
    'email,fullName\nnew.student@eduflow.dev,Youssef El Idrissi'
  );
  const [csvResult, setCsvResult] = useState<BulkCsvEnrollmentResult | null>(null);

  const canPublishCurricula = user?.role === 'PEDAGOGICAL_MANAGER' || user?.role === 'ADMIN';

  const loadAll = useCallback(async () => {
    try {
      const [curData, courseData, groupData] = await Promise.all([
        curriculumApi.listCurricula(true),
        curriculumApi.listCourses(true),
        curriculumApi.listGroups(),
      ]);
      setCurricula(curData);
      setCourses(courseData);
      setGroups(groupData);
      if (!csvCourseId && courseData[0]) setCsvCourseId(courseData[0].id);
      if (!csvGroupId && groupData[0]) setCsvGroupId(groupData[0].id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load management data');
    }
  }, [csvCourseId, csvGroupId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleInspectGroup = async (groupId: string) => {
    setError(null);
    try {
      const roster = await curriculumApi.getGroupMembers(groupId);
      setSelectedRoster(roster);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Access denied');
    }
  };

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setToast(null);
    try {
      await curriculumApi.createCourse({
        stableKey: stableKey.trim() || code.trim().toUpperCase(),
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        language,
        accessCode: accessCode.trim() || null,
        maxCapacity: maxCapacity ? Number(maxCapacity) : null,
        gamificationConfig: {
          enabled: enableGame,
          xpEnabled: enableGame,
          leaguesEnabled: enableGame,
          dailyQuestsEnabled: enableGame,
          badgesEnabled: enableGame,
          ambushQuestionsEnabled: enableGame,
        },
      });
      setCode('');
      setStableKey('');
      setTitle('');
      setDescription('');
      setAccessCode('');
      setMaxCapacity('');
      setToast(t('manage.courseCreatedToast'));
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create course');
    }
  };

  const handleToggleCourseGame = async (course: CourseSummary) => {
    const nextEnabled = !course.gamificationConfig.enabled;
    await curriculumApi.updateCourse(course.id, {
      gamificationConfig: {
        enabled: nextEnabled,
        xpEnabled: nextEnabled,
        leaguesEnabled: nextEnabled,
        dailyQuestsEnabled: nextEnabled,
        badgesEnabled: nextEnabled,
        ambushQuestionsEnabled: nextEnabled,
      },
    });
    await loadAll();
  };

  const handlePublishCourse = async (courseId: string) => {
    await curriculumApi.publishCourse(courseId);
    await loadAll();
  };

  const handlePublishCurriculum = async (curriculumId: string) => {
    await curriculumApi.publishCurriculum(curriculumId);
    await loadAll();
  };

  const handleCsvImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!csvCourseId || !csvGroupId) return;
    setError(null);
    try {
      const res = await curriculumApi.importCsv({
        courseId: csvCourseId,
        groupId: csvGroupId,
        csvContent,
      });
      setCsvResult(res);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'CSV import failed');
    }
  };

  const cardClass = isGameMode ? 'game-card p-6 space-y-4' : 'academic-card p-6 space-y-4';
  const inputClass = isGameMode
    ? 'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none'
    : 'w-full rounded-lg border-2 border-slate-900 bg-white px-3 py-2 text-xs text-slate-950';

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t('manage.title')}</h1>
        <p className={isGameMode ? 'mt-1 text-sm text-slate-400' : 'mt-1 text-sm text-slate-700'}>
          {t('manage.subtitle')}
        </p>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-300">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Versioned Curricula */}
        <section className={cardClass}>
          <div className="flex items-center gap-2">
            <BookCheck className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-extrabold">{t('manage.curriculaTitle')}</h2>
          </div>

          <div className="space-y-3">
            {curricula.map((cur) => (
              <div
                key={cur.id}
                className={
                  isGameMode
                    ? 'flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5'
                    : 'flex items-center justify-between gap-3 rounded-lg border border-slate-900 bg-slate-50 p-3.5'
                }
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold">
                      {cur.stableKey} v{cur.versionNumber}
                    </span>
                    <span
                      className={
                        cur.publicationStatus === 'PUBLISHED'
                          ? 'rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300'
                          : 'rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300'
                      }
                    >
                      {cur.publicationStatus}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-bold">{cur.title}</div>
                </div>
                {canPublishCurricula && cur.publicationStatus === 'DRAFT' && (
                  <button
                    type="button"
                    onClick={() => void handlePublishCurriculum(cur.id)}
                    className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                  >
                    {t('manage.publishButton')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Student Groups (Strict Instructor Group Isolation) */}
        <section className={cardClass}>
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-extrabold">{t('manage.groupsTitle')}</h2>
          </div>

          <p className="flex items-start gap-2 text-xs opacity-80">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>{t('manage.groupIsolationNote')}</span>
          </p>

          <div className="space-y-2.5">
            {groups.map((g) => (
              <div
                key={g.id}
                className={
                  isGameMode
                    ? 'flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3'
                    : 'flex items-center justify-between rounded-lg border border-slate-900 bg-slate-50 p-3'
                }
              >
                <div>
                  <div className="font-mono text-xs font-extrabold">{g.code}</div>
                  <div className="text-xs opacity-80">
                    {g.name} ({g.academicYear}) · {g.memberCount}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleInspectGroup(g.id)}
                  className="rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-200 hover:bg-indigo-500/35"
                >
                  {t('manage.viewMembers')}
                </button>
              </div>
            ))}
          </div>

          {selectedRoster && (
            <div className="rounded-xl border border-slate-700 p-3 text-xs space-y-2">
              <div className="font-extrabold">
                {t('manage.membersTitle', { code: selectedRoster.group.code })}
              </div>
              <ul className="space-y-1">
                {selectedRoster.members.map((m) => (
                  <li key={m.learnerId} className="flex justify-between font-mono text-[11px]">
                    <span>{m.fullName}</span>
                    <span className="opacity-75">{m.email}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Create Course Form (Independent Language + Game Config) */}
        <section className={cardClass}>
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-extrabold">{t('manage.createCourseTitle')}</h2>
          </div>

          <form onSubmit={(e) => void handleCreateCourse(e)} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold">{t('manage.courseCode')}</label>
              <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS-301" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold">{t('manage.courseStableKey')}</label>
              <input value={stableKey} onChange={(e) => setStableKey(e.target.value)} placeholder="CS301" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold">{t('manage.courseTitle')}</label>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold">{t('manage.courseDescription')}</label>
              <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold">{t('manage.courseLanguageLabel')}</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputClass}>
                <option value="en">English (en)</option>
                <option value="fr">Français (fr)</option>
                <option value="es">Español (es)</option>
                <option value="de">Deutsch (de)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold">{t('manage.courseAccessCode')}</label>
              <input value={accessCode} onChange={(e) => setAccessCode(e.target.value)} placeholder="OPT2026" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold">{t('manage.courseCapacity')}</label>
              <input type="number" min={1} value={maxCapacity} onChange={(e) => setMaxCapacity(e.target.value)} className={inputClass} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold sm:col-span-2">
              <input type="checkbox" checked={enableGame} onChange={(e) => setEnableGame(e.target.checked)} />
              <span>{t('manage.enableGamification')}</span>
            </label>
            <button
              type="submit"
              className="sm:col-span-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-400"
            >
              {t('manage.createCourseButton')}
            </button>
          </form>
        </section>

        {/* Bulk CSV Enrollment by Group */}
        <section className={cardClass}>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-extrabold">{t('manage.csvTitle')}</h2>
          </div>

          <form onSubmit={(e) => void handleCsvImport(e)} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold">{t('manage.csvCourseLabel')}</label>
                <select value={csvCourseId} onChange={(e) => setCsvCourseId(e.target.value)} className={inputClass}>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold">{t('manage.csvGroupLabel')}</label>
                <select value={csvGroupId} onChange={(e) => setCsvGroupId(e.target.value)} className={inputClass}>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.code} — {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              rows={4}
              value={csvContent}
              onChange={(e) => setCsvContent(e.target.value)}
              placeholder={t('manage.csvPlaceholder')}
              className={`${inputClass} font-mono`}
            />

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('manage.csvImportButton')}</span>
            </button>
          </form>

          {csvResult && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-300">
              {t('manage.csvResultSummary', {
                enrolled: csvResult.enrolledCount,
                waitlisted: csvResult.waitlistedCount,
                already: csvResult.alreadyEnrolledCount,
                created: csvResult.createdLearnersCount,
              })}
            </div>
          )}
        </section>
      </div>

      {/* Per-Course Gamification & Publish Controls */}
      <section className={cardClass}>
        <h2 className="text-base font-extrabold">{t('dashboard.catalogTitle')}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {courses.map((c) => (
            <div
              key={c.id}
              className={
                isGameMode
                  ? 'flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs'
                  : 'flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-900 bg-slate-50 p-3 text-xs'
              }
            >
              <div>
                <div className="font-mono font-extrabold">
                  {c.code} · {c.language.toUpperCase()} · {c.publicationStatus}
                </div>
                <div className="font-semibold">{c.title}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleCourseGame(c)}
                  className="rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-2.5 py-1 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/35"
                >
                  {c.gamificationConfig.enabled
                    ? t('manage.toggleGameOff')
                    : t('manage.toggleGameOn')}
                </button>
                {c.publicationStatus === 'DRAFT' && (
                  <button
                    type="button"
                    onClick={() => void handlePublishCourse(c.id)}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950"
                  >
                    {t('manage.publishButton')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
