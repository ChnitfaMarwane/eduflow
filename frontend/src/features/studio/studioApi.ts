import { apiRequest } from '../../services/apiClient';
import type { LessonDetail, LessonType, ModuleDetail } from '../../types/eduflow';

export interface BossQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface BossDetail {
  id: string;
  courseId: string;
  moduleId: string | null;
  bossType: 'CHAPTER' | 'FINAL' | string;
  title: string;
  subtitle: string | null;
  themeKey: string | null;
  avatarEmoji: string | null;
  maxHp: number;
  passThresholdPct: number;
  xpReward: number;
  fastTrackBonusXp: number;
  coinsReward: number;
  questions: BossQuestion[];
  ambushQuestions: BossQuestion[];
}

export type BossUpsertPayload = Omit<BossDetail, 'id' | 'courseId' | 'moduleId' | 'bossType'>;

export interface AutoGenerateResult {
  courseId: string;
  courseCode: string;
  title: string;
  publicationStatus: string;
  chaptersCreated: number;
  lessonsCreated: number;
  bossesCreated: number;
  kickoffClassroomId: string | null;
  generatorMode: string;
  chapters: Array<{ moduleId: string; title: string; lessonCount: number; bossTitle: string }>;
}

export interface LessonPayload {
  title: string;
  contentMarkdown: string;
  lessonType: LessonType;
  estimatedMinutes: number;
  keyTakeaways: string[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalizeQuestion(q: any): BossQuestion {
  const rawOpts: any[] = Array.isArray(q?.options) ? q.options : [];
  const options = rawOpts.map((o) => (typeof o === 'string' ? o : String(o?.text ?? '')));
  let correctIndex = typeof q?.correctIndex === 'number' ? q.correctIndex : 0;
  if (q?.correctOptionId != null) {
    const idx = rawOpts.findIndex((o) => typeof o === 'object' && o?.id === q.correctOptionId);
    if (idx >= 0) correctIndex = idx;
  }
  while (options.length < 2) options.push('');
  return { prompt: String(q?.prompt ?? ''), options, correctIndex, explanation: q?.explanation ?? '' };
}

function normalizeBoss(b: any): BossDetail {
  return {
    ...b,
    questions: (b.questions ?? []).map(normalizeQuestion),
    ambushQuestions: (b.ambushQuestions ?? []).map(normalizeQuestion),
  };
}

export const studioApi = {
  autoGenerate: (form: FormData) =>
    apiRequest<AutoGenerateResult>('/api/v1/curriculum/courses/auto-generate', {
      method: 'POST',
      body: form,
    }),

  createModule: (courseId: string, payload: { title: string; description?: string }) =>
    apiRequest<ModuleDetail>(`/api/v1/courses/${courseId}/modules`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateModule: (courseId: string, moduleId: string, payload: { title?: string; description?: string }) =>
    apiRequest<ModuleDetail>(`/api/v1/courses/${courseId}/modules/${moduleId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createLesson: (courseId: string, moduleId: string, payload: LessonPayload) =>
    apiRequest<LessonDetail>(`/api/v1/courses/${courseId}/modules/${moduleId}/lessons`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateLesson: (courseId: string, moduleId: string, lessonId: string, payload: Partial<LessonPayload>) =>
    apiRequest<LessonDetail>(
      `/api/v1/courses/${courseId}/modules/${moduleId}/lessons/${lessonId}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),

  listBosses: (courseId: string) =>
    apiRequest<any[]>(`/api/v1/gamification/courses/${courseId}/bosses`).then((r) => r.map(normalizeBoss)),

  upsertChapterBoss: (courseId: string, moduleId: string, payload: BossUpsertPayload) =>
    apiRequest<BossDetail>(`/api/v1/gamification/courses/${courseId}/modules/${moduleId}/boss`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  upsertFinalBoss: (courseId: string, payload: BossUpsertPayload) =>
    apiRequest<BossDetail>(`/api/v1/gamification/courses/${courseId}/final-boss`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
