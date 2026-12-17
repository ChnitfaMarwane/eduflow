import { apiRequest } from './apiClient';
import type {
  AnnouncementDto,
  CreateExamPayload,
  CreateQuestionPayload,
  ExamAttemptSession,
  ExamSummary,
  GradeFormulaDto,
  GraderRoleSlot,
  IncidentDto,
  IncidentType,
  ProctorRoomSnapshot,
  QuestionBankItem,
  RectificationDto,
  SaveAnswerAck,
  SaveAnswerPayload,
  SubmissionGradeRow,
} from '../types/exam';

export const examApi = {
  // Question Bank
  listQuestions: (courseId: string) =>
    apiRequest<QuestionBankItem[]>(`/api/v1/questions?courseId=${encodeURIComponent(courseId)}`),

  createQuestion: (payload: CreateQuestionPayload) =>
    apiRequest<QuestionBankItem>('/api/v1/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Exams & Attempts
  listExams: (courseId?: string) =>
    apiRequest<ExamSummary[]>(
      courseId ? `/api/v1/exams?courseId=${encodeURIComponent(courseId)}` : '/api/v1/exams'
    ),

  createExam: (payload: CreateExamPayload) =>
    apiRequest<ExamSummary>('/api/v1/exams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startOrResumeAttempt: (examId: string) =>
    apiRequest<ExamAttemptSession>(`/api/v1/exams/${examId}/attempts/start`, {
      method: 'POST',
    }),

  saveSingleAnswer: (attemptId: string, answer: SaveAnswerPayload) =>
    apiRequest<SaveAnswerAck>(`/api/v1/exam-attempts/${attemptId}/answers`, {
      method: 'PUT',
      body: JSON.stringify(answer),
    }),

  saveAnswersBatch: (attemptId: string, answers: SaveAnswerPayload[]) =>
    apiRequest<SaveAnswerAck>(`/api/v1/exam-attempts/${attemptId}/answers/batch`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  submitAttempt: (attemptId: string) =>
    apiRequest<ExamAttemptSession>(`/api/v1/exam-attempts/${attemptId}/submit`, {
      method: 'POST',
    }),

  // Proctoring & Risk Radar
  reportIncident: (attemptId: string, incidentType: IncidentType, details?: string) =>
    apiRequest<IncidentDto>(`/api/v1/proctoring/attempts/${attemptId}/incidents`, {
      method: 'POST',
      body: JSON.stringify({
        incidentType,
        details: details ?? null,
        clientTimestamp: new Date().toISOString(),
      }),
    }),

  getProctorRoom: (examId: string) =>
    apiRequest<ProctorRoomSnapshot>(`/api/v1/proctoring/exams/${examId}/room`),

  sendAnnouncement: (examId: string, message: string) =>
    apiRequest<AnnouncementDto>(`/api/v1/proctoring/exams/${examId}/announcements`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  grantExtraTime: (examId: string, extraMinutes: number, attemptId?: string, reason?: string) =>
    apiRequest<{ examId: string; affectedCandidates: number; extraMinutes: number; serverNowUtc: string }>(
      `/api/v1/proctoring/exams/${examId}/extra-time`,
      {
        method: 'POST',
        body: JSON.stringify({
          attemptId: attemptId ?? null,
          extraMinutes,
          reason: reason ?? null,
        }),
      }
    ),

  // Grading, Jury Validation & Audited Rectifications
  listSubmissions: (examId: string) =>
    apiRequest<SubmissionGradeRow[]>(`/api/v1/grading/exams/${examId}/submissions`),

  submitReview: (attemptId: string, slot: GraderRoleSlot, awardedScore: number, rubricNotes: string) =>
    apiRequest<SubmissionGradeRow>(`/api/v1/grading/attempts/${attemptId}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ slot, awardedScore, rubricNotes }),
    }),

  juryValidateAndPublish: (examId: string) =>
    apiRequest<Record<string, unknown>>(`/api/v1/grading/exams/${examId}/jury-validate`, {
      method: 'POST',
    }),

  rectifyGrade: (attemptId: string, newScore: number, reason: string) =>
    apiRequest<RectificationDto>(`/api/v1/grading/attempts/${attemptId}/rectifications`, {
      method: 'POST',
      body: JSON.stringify({ newScore, reason }),
    }),

  listRectifications: (examId: string) =>
    apiRequest<RectificationDto[]>(`/api/v1/grading/exams/${examId}/rectifications`),

  getCourseFormula: (courseId: string) =>
    apiRequest<GradeFormulaDto>(`/api/v1/grading/courses/${courseId}/formula`),

  updateCourseFormula: (
    courseId: string,
    examWeight: number,
    assignmentWeight: number,
    participationWeight: number
  ) =>
    apiRequest<GradeFormulaDto>(`/api/v1/grading/courses/${courseId}/formula`, {
      method: 'PUT',
      body: JSON.stringify({ examWeight, assignmentWeight, participationWeight }),
    }),
};
