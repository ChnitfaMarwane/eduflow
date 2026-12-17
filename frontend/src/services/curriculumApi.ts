import { apiRequest } from './apiClient';
import type {
  BulkCsvEnrollmentResult,
  CourseDetail,
  CourseSummary,
  CurriculumSummary,
  GamificationConfig,
  GroupMembersDetail,
  LessonProgress,
  ProgressStatus,
  SkillTreeResponse,
  StudentGroup,
} from '../types/eduflow';

export const curriculumApi = {
  listCurricula: (includeDrafts = false) =>
    apiRequest<CurriculumSummary[]>(`/api/v1/curricula?includeDrafts=${includeDrafts}`),

  publishCurriculum: (curriculumId: string) =>
    apiRequest<CurriculumSummary>(`/api/v1/curricula/${curriculumId}/publish`, { method: 'POST' }),

  listCourses: (includeDrafts = false) =>
    apiRequest<CourseSummary[]>(`/api/v1/courses?includeDrafts=${includeDrafts}`),

  getCourseDetail: (courseId: string) => apiRequest<CourseDetail>(`/api/v1/courses/${courseId}`),

  createCourse: (payload: {
    semesterId?: string | null;
    stableKey: string;
    code: string;
    title: string;
    description: string;
    language: string;
    maxCapacity?: number | null;
    accessCode?: string | null;
    gamificationConfig: GamificationConfig;
  }) =>
    apiRequest<CourseSummary>('/api/v1/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCourse: (
    courseId: string,
    payload: {
      language?: string;
      gamificationConfig?: GamificationConfig;
      maxCapacity?: number | null;
    }
  ) =>
    apiRequest<CourseSummary>(`/api/v1/courses/${courseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  publishCourse: (courseId: string) =>
    apiRequest<CourseSummary>(`/api/v1/courses/${courseId}/publish`, { method: 'POST' }),

  getSkillTree: (curriculumId?: string) =>
    apiRequest<SkillTreeResponse>(
      curriculumId ? `/api/v1/skill-tree?curriculumId=${curriculumId}` : '/api/v1/skill-tree'
    ),

  enroll: (courseId: string) =>
    apiRequest('/api/v1/enrollments', {
      method: 'POST',
      body: JSON.stringify({ courseId }),
    }),

  redeemAccessCode: (accessCode: string) =>
    apiRequest('/api/v1/enrollments/redeem-code', {
      method: 'POST',
      body: JSON.stringify({ accessCode }),
    }),

  dropEnrollment: (courseId: string) =>
    apiRequest<void>(`/api/v1/enrollments/${courseId}`, { method: 'DELETE' }),

  importCsv: (payload: { courseId: string; groupId: string; csvContent: string }) =>
    apiRequest<BulkCsvEnrollmentResult>('/api/v1/enrollments/import-csv', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateLessonProgress: (
    lessonId: string,
    payload: {
      status: ProgressStatus;
      deltaActiveSeconds: number;
      videoResumePositionSeconds: number;
      scorePercentage?: number | null;
    }
  ) =>
    apiRequest<LessonProgress>(`/api/v1/progress/lessons/${lessonId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listGroups: () => apiRequest<StudentGroup[]>('/api/v1/groups'),

  getGroupMembers: (groupId: string) =>
    apiRequest<GroupMembersDetail>(`/api/v1/groups/${groupId}/members`),
};
