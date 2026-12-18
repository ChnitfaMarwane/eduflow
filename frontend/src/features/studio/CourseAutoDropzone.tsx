import { CheckCircle2, FileUp, Sparkles } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { useThemeMode } from '../../context/ThemeModeContext';
import { ApiError } from '../../services/apiClient';
import { studioApi, type AutoGenerateResult } from './studioApi';

const ACCEPTED = ['.pdf', '.md', '.txt'];

interface Props {
  onGenerated?: (result: AutoGenerateResult) => void;
}

export function CourseAutoDropzone({ onGenerated }: Props) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('en');
  const [publishImmediately, setPublishImmediately] = useState(false);
  const [scheduleKickoffClass, setScheduleKickoffClass] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AutoGenerateResult | null>(null);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    const ok = ACCEPTED.some((ext) => f.name.toLowerCase().endsWith(ext));
    if (!ok) {
      setError(t('studio.badFileType', 'Only .pdf, .md or .txt files are supported'));
      return;
    }
    setError(null);
    setFile(f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const canGenerate = !busy && (file !== null || rawText.trim().length > 0);

  const generate = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const form = new FormData();
      if (file) form.append('file', file);
      if (rawText.trim()) form.append('rawText', rawText.trim());
      if (courseCode.trim()) form.append('courseCode', courseCode.trim().toUpperCase());
      if (title.trim()) form.append('title', title.trim());
      form.append('language', language);
      form.append('publishImmediately', String(publishImmediately));
      form.append('scheduleKickoffClass', String(scheduleKickoffClass));
      const res = await studioApi.autoGenerate(form);
      setResult(res);
      onGenerated?.(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('studio.generateFailed', 'Course generation failed'));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setResult(null);
    setFile(null);
    setRawText('');
    setTitle('');
    setCourseCode('');
  };

  if (result) {
    return (
      <GameCard variant="command" className="space-y-4 p-6">
        <div className="flex items-center gap-2 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
          <h2 className="text-base font-bold">
            {t('studio.generatedTitle', 'Course generated!')} {result.courseCode} — {result.title}
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            [t('studio.chapters', 'Chapters'), result.chaptersCreated],
            [t('studio.lessons', 'Lessons'), result.lessonsCreated],
            [t('studio.bosses', 'Bosses'), result.bossesCreated],
            [t('studio.status', 'Status'), result.publicationStatus],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-3 text-center">
              <div className="text-lg font-bold text-slate-900">{value}</div>
              <div className="text-[11px] font-semibold text-slate-500">{label}</div>
            </div>
          ))}
        </div>
        <ul className="space-y-1 text-xs text-slate-700">
          {result.chapters.map((c) => (
            <li key={c.moduleId} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5">
              <span className="font-semibold">{c.title}</span>
              <span className="text-slate-500">
                {c.lessonCount} {t('studio.lessons', 'Lessons').toLowerCase()} · 👹 {c.bossTitle}
              </span>
            </li>
          ))}
        </ul>
        {result.kickoffClassroomId && (
          <p className="text-xs font-bold text-sky-700">
            {t('studio.kickoffScheduled', 'Kickoff live class scheduled')}
          </p>
        )}
        <div className="flex gap-2">
          <Link to={`/courses/${result.courseId}`}>
            <GameButton type="button" variant="play" size="sm">
              {t('studio.openCourse', 'Open Course')}
            </GameButton>
          </Link>
          <GameButton type="button" variant="ghost" size="sm" onClick={reset}>
            {t('studio.dropAnother', 'Drop another')}
          </GameButton>
        </div>
      </GameCard>
    );
  }

  return (
    <GameCard variant="command" className="space-y-4 p-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
          dragging
            ? 'border-violet-500 bg-violet-50 ' + (isGameSkin ? 'shadow-[0_0_24px_rgba(139,92,246,0.45)]' : '')
            : 'border-slate-300 bg-slate-50 hover:border-violet-400'
        }`}
      >
        <FileUp className="h-8 w-8 text-violet-500" />
        <div className="text-sm font-bold text-slate-800">
          {file ? file.name : t('studio.dropHere', 'Drop your course file here (.pdf, .md, .txt)')}
        </div>
        <div className="text-[11px] text-slate-500">{t('studio.orClick', 'or click to browse')}</div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.md,.txt"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />
      </div>

      <textarea
        rows={4}
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder={t('studio.pasteSyllabus', '…or paste your raw syllabus text')}
        className="skin-input text-xs"
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <input value={courseCode} onChange={(e) => setCourseCode(e.target.value)} placeholder={t('studio.courseCodeOptional', 'Course code (optional)')} className="skin-input" />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('studio.titleOptional', 'Title (optional)')} className="skin-input" />
        <select value={language} onChange={(e) => setLanguage(e.target.value)} className="skin-input">
          <option value="en">English (en)</option>
          <option value="fr">Français (fr)</option>
          <option value="es">Español (es)</option>
          <option value="de">Deutsch (de)</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-700">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={publishImmediately} onChange={(e) => setPublishImmediately(e.target.checked)} />
          {t('studio.publishNow', 'Publish immediately')}
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={scheduleKickoffClass} onChange={(e) => setScheduleKickoffClass(e.target.checked)} />
          {t('studio.scheduleKickoff', 'Schedule kickoff live class')}
        </label>
      </div>

      {error && <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{error}</div>}

      <GameButton type="button" variant="guild" size="md" className="w-full" disabled={!canGenerate} onClick={() => void generate()}>
        <Sparkles className="h-4 w-4" />
        <span>{busy ? t('studio.generating', 'Generating…') : t('studio.generate', 'Generate full course')}</span>
      </GameButton>
    </GameCard>
  );
}
