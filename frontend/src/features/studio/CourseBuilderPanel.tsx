import { Check, ChevronDown, ChevronRight, Plus, Save, Skull, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { BOSS_ROSTER, BossCharacter, resolveBossCharacterKey, type BossPreset } from '../../components/game/BossCharacter';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { ApiError } from '../../services/apiClient';
import { curriculumApi } from '../../services/curriculumApi';
import type { CourseDetail, CourseSummary, LessonType } from '../../types/eduflow';
import { studioApi, type BossDetail, type BossQuestion, type BossUpsertPayload } from './studioApi';

const LABEL = 'mb-1 block text-[11px] font-bold text-slate-700';

function defaultBoss(title: string): BossUpsertPayload {
  return {
    title,
    subtitle: '',
    themeKey: 'default',
    avatarEmoji: '👹',
    maxHp: 100,
    passThresholdPct: 70,
    xpReward: 200,
    fastTrackBonusXp: 50,
    coinsReward: 100,
    questions: [],
    ambushQuestions: [],
  };
}

const emptyQuestion = (): BossQuestion => ({ prompt: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' });

function QuestionList({
  label,
  items,
  onChange,
}: {
  label: string;
  items: BossQuestion[];
  onChange: (q: BossQuestion[]) => void;
}) {
  const { t } = useTranslation();
  const patch = (i: number, p: Partial<BossQuestion>) =>
    onChange(items.map((q, idx) => (idx === i ? { ...q, ...p } : q)));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-700">
          {label} ({items.length})
        </span>
        <GameButton type="button" variant="ghost" size="sm" onClick={() => onChange([...items, emptyQuestion()])}>
          <Plus className="h-3 w-3" /> {t('studio.addQuestion', 'Add Question')}
        </GameButton>
      </div>
      {items.map((q, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <div className="flex gap-2">
            <input value={q.prompt} onChange={(e) => patch(i, { prompt: e.target.value })} placeholder={t('studio.questionPrompt', 'Question')} className="skin-input" />
            <button type="button" aria-label="remove" onClick={() => onChange(items.filter((_, idx) => idx !== i))} className="text-rose-500">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {q.options.map((opt, oi) => (
              <label key={oi} className="flex items-center gap-1.5 text-xs">
                <input type="radio" checked={q.correctIndex === oi} onChange={() => patch(i, { correctIndex: oi })} title={t('studio.correct', 'Correct answer')} />
                <input
                  value={opt}
                  onChange={(e) => patch(i, { options: q.options.map((o, k) => (k === oi ? e.target.value : o)) })}
                  placeholder={`${t('studio.option', 'Option')} ${oi + 1}`}
                  className="skin-input"
                />
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function BossEditor({
  initial,
  fallbackTitle,
  onSave,
}: {
  initial: BossDetail | undefined;
  fallbackTitle: string;
  onSave: (payload: BossUpsertPayload) => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const isFr = i18n.language === 'fr';
  const [boss, setBoss] = useState<BossUpsertPayload>(() => (initial ? { ...defaultBoss(fallbackTitle), ...initial } : defaultBoss(fallbackTitle)));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof BossUpsertPayload>(k: K, v: BossUpsertPayload[K]) => setBoss((b) => ({ ...b, [k]: v }));

  const activeKey = resolveBossCharacterKey(boss.themeKey, boss.avatarEmoji, false);

  const handleAssignPreset = (preset: BossPreset) => {
    setBoss((prev) => ({
      ...prev,
      themeKey: preset.themeKey,
      avatarEmoji: preset.avatarEmoji,
      title: prev.title === fallbackTitle || BOSS_ROSTER.some((p) => p.nameEn === prev.title || p.nameFr === prev.title)
        ? (isFr ? preset.nameFr : preset.nameEn)
        : prev.title,
      maxHp: preset.maxHp,
      xpReward: preset.xpReward,
      coinsReward: preset.coinsReward,
    }));
  };

  return (
    <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-violet-800">
          <Skull className="h-4 w-4" /> {t('studio.assignBoss', 'Assign Chapter Boss')}
        </div>
        <span className="font-mono text-[11px] font-bold text-violet-600">
          {boss.maxHp} HP · +{boss.xpReward} XP
        </span>
      </div>

      {/* Visual Boss Roster Picker — assign a ready-made boss in 1 click */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {BOSS_ROSTER.map((preset) => {
          const selected = activeKey === preset.key;
          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => handleAssignPreset(preset)}
              className={`relative flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-center transition ${
                selected
                  ? 'border-violet-600 bg-violet-100/90 shadow-md ring-2 ring-violet-300'
                  : 'border-slate-200 bg-white hover:border-violet-300'
              }`}
            >
              {selected && (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-violet-600 text-white">
                  <Check className="h-2.5 w-2.5" />
                </span>
              )}
              <div className={`flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br p-1 ${preset.bgGradient}`}>
                <BossCharacter themeKey={preset.themeKey} avatarEmoji={preset.avatarEmoji} />
              </div>
              <span className="line-clamp-1 text-[11px] font-bold text-slate-800">
                {isFr ? preset.nameFr : preset.nameEn}
              </span>
            </button>
          );
        })}
      </div>

      <div>
        <label className={LABEL}>{t('studio.bossTitle', 'Boss name')}</label>
        <input value={boss.title} onChange={(e) => set('title', e.target.value)} className="skin-input" />
      </div>

      <QuestionList label={t('studio.questions', 'Questions')} items={boss.questions} onChange={(q) => set('questions', q)} />

      <GameButton
        type="button"
        variant="guild"
        size="sm"
        disabled={saving || !boss.title.trim()}
        onClick={() => {
          setSaving(true);
          void onSave(boss).finally(() => setSaving(false));
        }}
      >
        <Save className="h-3.5 w-3.5" /> {t('studio.saveBoss', 'Save boss')}
      </GameButton>
    </div>
  );
}

function AddLessonForm({ onSubmit }: { onSubmit: (p: { title: string; contentMarkdown: string; lessonType: LessonType; estimatedMinutes: number; keyTakeaways: string[] }) => Promise<void> }) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<LessonType>('ARTICLE');
  const [minutes, setMinutes] = useState(10);
  const [takeaways, setTakeaways] = useState(['', '', '']);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await onSubmit({
      title: title.trim(),
      contentMarkdown: content,
      lessonType: type,
      estimatedMinutes: minutes,
      keyTakeaways: takeaways.map((x) => x.trim()).filter(Boolean),
    });
    setTitle('');
    setContent('');
    setTakeaways(['', '', '']);
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2">
      <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('studio.lessonTitle', 'Lesson title')} className="skin-input" />
      <div className="grid grid-cols-2 gap-2">
        <select value={type} onChange={(e) => setType(e.target.value as LessonType)} className="skin-input">
          {(['ARTICLE', 'VIDEO', 'QUIZ', 'PRACTICE'] as LessonType[]).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <input type="number" min={1} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="skin-input" title={t('studio.minutes', 'Minutes')} />
      </div>
      <textarea rows={3} value={content} onChange={(e) => setContent(e.target.value)} placeholder={t('studio.lessonContent', 'Content (Markdown)')} className="skin-input sm:col-span-2" />
      {takeaways.map((tk, i) => (
        <input key={i} value={tk} onChange={(e) => setTakeaways(takeaways.map((x, k) => (k === i ? e.target.value : x)))} placeholder={`💡 ${t('studio.takeaway', 'Key takeaway')} ${i + 1}`} className="skin-input" />
      ))}
      <div className="sm:col-span-2">
        <GameButton type="submit" variant="play" size="sm">
          <Plus className="h-3 w-3" /> {t('studio.addLesson', 'Add Lesson')}
        </GameButton>
      </div>
    </form>
  );
}

interface Props {
  courses: CourseSummary[];
  onCoursesChanged: () => void | Promise<void>;
}

export function CourseBuilderPanel({ courses, onCoursesChanged }: Props) {
  const { t } = useTranslation();
  const [courseId, setCourseId] = useState('');
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [bosses, setBosses] = useState<BossDetail[]>([]);
  const [openModule, setOpenModule] = useState<string | null>(null);
  const [newChapter, setNewChapter] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('en');

  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : t('studio.actionFailed', 'Action failed'));

  const load = useCallback(async (id: string) => {
    if (!id) {
      setDetail(null);
      setBosses([]);
      return;
    }
    try {
      const [d, b] = await Promise.all([curriculumApi.getCourseDetail(id), studioApi.listBosses(id).catch(() => [])]);
      setDetail(d);
      setBosses(b);
    } catch (err) {
      fail(err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load(courseId);
  }, [courseId, load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setError(null);
    setMsg(null);
    try {
      await fn();
      setMsg(ok);
      await load(courseId);
    } catch (err) {
      fail(err);
    }
  };

  const createCourse = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const c = await curriculumApi.createCourse({
        stableKey: code.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        language,
        gamificationConfig: { enabled: true, xpEnabled: true, leaguesEnabled: true, dailyQuestsEnabled: true, badgesEnabled: true, ambushQuestionsEnabled: true },
      });
      setCode('');
      setTitle('');
      setDescription('');
      await onCoursesChanged();
      setCourseId(c.id);
    } catch (err) {
      fail(err);
    }
  };

  const chapterBoss = (moduleId: string) => bosses.find((b) => b.moduleId === moduleId && b.bossType !== 'FINAL');
  const finalBoss = bosses.find((b) => b.bossType === 'FINAL');

  return (
    <GameCard variant="command" className="space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="skin-input max-w-sm">
          <option value="">{t('studio.newCourse', '➕ New course…')}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">{msg}</div>}
      {error && <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{error}</div>}

      {!courseId && (
        <form onSubmit={(e) => void createCourse(e)} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL}>{t('manage.courseCode', 'Course code')}</label>
            <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS-301" className="skin-input" />
          </div>
          <div>
            <label className={LABEL}>{t('manage.courseLanguageLabel', 'Language')}</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="skin-input">
              <option value="en">English (en)</option>
              <option value="fr">Français (fr)</option>
              <option value="es">Español (es)</option>
              <option value="de">Deutsch (de)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL}>{t('manage.courseTitle', 'Title')}</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="skin-input" />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL}>{t('manage.courseDescription', 'Description')}</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="skin-input" />
          </div>
          <div className="sm:col-span-2">
            <GameButton type="submit" variant="guild" size="md" className="w-full">
              {t('manage.createCourseButton', 'Create course')}
            </GameButton>
          </div>
        </form>
      )}

      {detail && (
        <div className="space-y-2">
          {detail.modules.map((m) => {
            const open = openModule === m.id;
            const boss = chapterBoss(m.id);
            return (
              <div key={m.id} className="rounded-xl border border-slate-200 bg-white">
                <button type="button" onClick={() => setOpenModule(open ? null : m.id)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-bold">
                  {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="flex-1">{m.title}</span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {m.lessons.length} {t('studio.lessons', 'Lessons').toLowerCase()} · {boss ? `${boss.avatarEmoji ?? '👹'} ${boss.title}` : t('studio.noBoss', 'no boss')}
                  </span>
                </button>
                {open && (
                  <div className="space-y-3 border-t border-slate-100 p-3">
                    <ul className="space-y-1 text-xs">
                      {m.lessons.map((l) => (
                        <li key={l.id} className="rounded-lg bg-slate-50 px-3 py-1.5">
                          <span className="font-semibold">{l.title}</span>
                          <span className="ml-2 text-slate-500">{l.keyTakeaways.length} 💡</span>
                        </li>
                      ))}
                    </ul>
                    <AddLessonForm onSubmit={(p) => run(() => studioApi.createLesson(courseId, m.id, p), t('studio.lessonAdded', 'Lesson added'))} />
                    <BossEditor
                      key={`${m.id}-${boss?.id ?? 'new'}`}
                      initial={boss}
                      fallbackTitle={`${m.title} Boss`}
                      onSave={(p) => run(() => studioApi.upsertChapterBoss(courseId, m.id, p), t('studio.bossSaved', 'Boss saved'))}
                    />
                  </div>
                )}
              </div>
            );
          })}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = newChapter.trim();
              if (!name) return;
              void run(() => studioApi.createModule(courseId, { title: name }), t('studio.chapterAdded', 'Chapter added')).then(() => setNewChapter(''));
            }}
            className="flex gap-2"
          >
            <input value={newChapter} onChange={(e) => setNewChapter(e.target.value)} placeholder={t('studio.chapterTitle', 'Chapter title')} className="skin-input" />
            <GameButton type="submit" variant="play" size="sm">
              <Plus className="h-3 w-3" /> {t('studio.addChapter', 'Add Chapter')}
            </GameButton>
          </form>

          <details className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
            <summary className="cursor-pointer text-sm font-bold text-amber-900">🏆 {t('studio.finalBoss', 'Final Boss')}</summary>
            <div className="mt-3">
              <BossEditor
                key={`final-${finalBoss?.id ?? 'new'}`}
                initial={finalBoss}
                fallbackTitle={`${detail.course.title} Final Boss`}
                onSave={(p) => run(() => studioApi.upsertFinalBoss(courseId, p), t('studio.bossSaved', 'Boss saved'))}
              />
            </div>
          </details>
        </div>
      )}
    </GameCard>
  );
}
