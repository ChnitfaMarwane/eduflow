import { BookCheck, Crown, FileSpreadsheet, Hammer, Settings2, Shield, Sparkles, Upload, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GameButton } from '../components/ui/GameButton';
import { GameCard } from '../components/ui/GameCard';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../context/ThemeModeContext';
import { CourseAutoDropzone, CourseBuilderPanel } from '../features/studio';
import { ApiError } from '../services/apiClient';
import { curriculumApi } from '../services/curriculumApi';
import type {
  BulkCsvEnrollmentResult,
  CourseSummary,
  CurriculumSummary,
  GroupMembersDetail,
  StudentGroup,
} from '../types/eduflow';

type TabKey = 'drop' | 'studio' | 'groups' | 'settings';

export function ManagePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameSkin } = useThemeMode();

  const [tab, setTab] = useState<TabKey>('drop');
  const [curricula, setCurricula] = useState<CurriculumSummary[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [groups, setGroups] = useState<StudentGroup[]>([]);
  const [selectedRoster, setSelectedRoster] = useState<GroupMembersDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setSelectedRoster(await curriculumApi.getGroupMembers(groupId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Access denied');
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
      const res = await curriculumApi.importCsv({ courseId: csvCourseId, groupId: csvGroupId, csvContent });
      setCsvResult(res);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'CSV import failed');
    }
  };

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Sparkles }> = [
    { key: 'drop', label: t('studio.tabDrop', 'Magic Course Drop'), icon: Sparkles },
    { key: 'studio', label: t('studio.tabStudio', 'Course Studio'), icon: Hammer },
    { key: 'groups', label: t('studio.tabGroups', 'Groups & CSV Enroll'), icon: Users },
    { key: 'settings', label: t('studio.tabSettings', 'Curricula & Settings'), icon: Settings2 },
  ];

  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-7 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        {isGameSkin && (
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-b-4 border-indigo-800 bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow">
            <Crown className="h-6 w-6" />
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isGameSkin ? t('manage.guildHallTitle') : t('manage.title')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">{t('manage.subtitle')}</p>
        </div>
      </div>

      <div role="tablist" className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
              tab === key
                ? 'bg-gradient-to-b from-violet-500 to-indigo-600 text-white shadow'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {tab === 'drop' && <CourseAutoDropzone onGenerated={() => void loadAll()} />}

      {tab === 'studio' && <CourseBuilderPanel courses={courses} onCoursesChanged={loadAll} />}

      {tab === 'groups' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <GameCard variant="command" className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold">{t('manage.groupsTitle')}</h2>
            </div>
            <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{t('manage.groupIsolationNote')}</span>
            </p>
            <div className="space-y-2.5">
              {groups.map((g) => (
                <div key={g.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
                  <div>
                    <div className="font-mono text-xs font-bold text-slate-900">{g.code}</div>
                    <div className="text-xs text-slate-600">
                      {g.name} ({g.academicYear}) · {g.memberCount}
                    </div>
                  </div>
                  <GameButton type="button" variant="ghost" size="sm" onClick={() => void handleInspectGroup(g.id)}>
                    {t('manage.viewMembers')}
                  </GameButton>
                </div>
              ))}
            </div>
            {selectedRoster && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="font-bold text-slate-900">
                  {t('manage.membersTitle', { code: selectedRoster.group.code })}
                </div>
                <ul className="space-y-1">
                  {selectedRoster.members.map((m) => (
                    <li key={m.learnerId} className="flex justify-between font-mono text-[11px] text-slate-700">
                      <span>{m.fullName}</span>
                      <span className="text-slate-500">{m.email}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </GameCard>

          <GameCard variant="command" className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-amber-600" />
              <h2 className="text-base font-bold">{t('manage.csvTitle')}</h2>
            </div>
            <form onSubmit={(e) => void handleCsvImport(e)} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">{t('manage.csvCourseLabel')}</label>
                  <select value={csvCourseId} onChange={(e) => setCsvCourseId(e.target.value)} className="skin-input">
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-700">{t('manage.csvGroupLabel')}</label>
                  <select value={csvGroupId} onChange={(e) => setCsvGroupId(e.target.value)} className="skin-input">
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
                className="skin-input font-mono text-xs"
              />
              <GameButton type="submit" variant="play" size="sm">
                <Upload className="h-3.5 w-3.5" />
                <span>{t('manage.csvImportButton')}</span>
              </GameButton>
            </form>
            {csvResult && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
                {t('manage.csvResultSummary', {
                  enrolled: csvResult.enrolledCount,
                  waitlisted: csvResult.waitlistedCount,
                  already: csvResult.alreadyEnrolledCount,
                  created: csvResult.createdLearnersCount,
                })}
              </div>
            )}
          </GameCard>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <GameCard variant="command" className="space-y-4 p-5">
            <div className="flex items-center gap-2">
              <BookCheck className="h-5 w-5 text-[#0056D2]" />
              <h2 className="text-base font-bold">{t('manage.curriculaTitle')}</h2>
            </div>
            <div className="space-y-3">
              {curricula.map((cur) => (
                <div key={cur.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {cur.stableKey} v{cur.versionNumber}
                      </span>
                      <span
                        className={
                          cur.publicationStatus === 'PUBLISHED'
                            ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800'
                            : 'rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800'
                        }
                      >
                        {cur.publicationStatus}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-slate-700">{cur.title}</div>
                  </div>
                  {canPublishCurricula && cur.publicationStatus === 'DRAFT' && (
                    <GameButton type="button" variant="play" size="sm" onClick={() => void handlePublishCurriculum(cur.id)}>
                      {t('manage.publishButton')}
                    </GameButton>
                  )}
                </div>
              ))}
            </div>
          </GameCard>

          <GameCard variant="command" className="space-y-4 p-5">
            <h2 className="text-base font-bold">{t('dashboard.catalogTitle')}</h2>
            <div className="space-y-2.5">
              {courses.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                  <div>
                    <div className="font-mono font-bold text-slate-900">
                      {c.code} · {c.language.toUpperCase()} · {c.publicationStatus}
                    </div>
                    <div className="font-semibold text-slate-600">{c.title}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <GameButton type="button" variant="ghost" size="sm" onClick={() => void handleToggleCourseGame(c)}>
                      {c.gamificationConfig.enabled ? t('manage.toggleGameOff') : t('manage.toggleGameOn')}
                    </GameButton>
                    {c.publicationStatus === 'DRAFT' && (
                      <GameButton type="button" variant="play" size="sm" onClick={() => void handlePublishCourse(c.id)}>
                        {t('manage.publishButton')}
                      </GameButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </GameCard>
        </div>
      )}
    </main>
  );
}
