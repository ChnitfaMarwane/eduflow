export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_BLANK'
  | 'MATCHING'
  | 'FREE_TEXT'
  | 'CODE'
  | 'FILE_UPLOAD';

export type ExamMode = 'OFFICIAL_PROCTORED' | 'PRACTICE_QUIZ';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'TIMED_OUT' | 'INVALIDATED';
export type GradingStatus =
  | 'PENDING'
  | 'AUTO_GRADED'
  | 'UNDER_REVIEW'
  | 'ARBITRATION_REQUIRED'
  | 'GRADED'
  | 'PUBLISHED';

export type IncidentType =
  | 'FULLSCREEN_EXIT'
  | 'TAB_SWITCH'
  | 'FOCUS_LOSS'
  | 'COPY_ATTEMPT'
  | 'PASTE_ATTEMPT'
  | 'CONTEXT_MENU'
  | 'NETWORK_OFFLINE'
  | 'NETWORK_RECONNECTED';

export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH';
export type RiskLevel = 'GREEN' | 'AMBER' | 'RED';
export type GraderRoleSlot = 'GRADER_1' | 'GRADER_2' | 'ARBITRATOR';

export interface SelectionPolicy {
  easyCount: number;
  mediumCount: number;
  hardCount: number;
}

export interface QuestionOption {
  id: string;
  text: string;
}

export interface QuestionBankItem {
  id: string;
  courseId: string;
  topic: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  prompt: string;
  options: QuestionOption[];
  answerKey: Record<string, unknown>;
  rubricText: string | null;
  points: number;
}

export interface CreateQuestionPayload {
  courseId: string;
  topic: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  prompt: string;
  options: QuestionOption[];
  answerKey: Record<string, unknown>;
  rubricText?: string;
  points: number;
}

export interface CreateExamPayload {
  courseId: string;
  title: string;
  description?: string;
  examMode: ExamMode;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  maxScore: number;
  selectionPolicy: SelectionPolicy;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  subjectInstructions?: string;
  doubleBlindEnabled: boolean;
}

export interface ExamSummary {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  title: string;
  description: string | null;
  examMode: ExamMode;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  maxScore: number;
  published: boolean;
  doubleBlindEnabled: boolean;
  juryValidated: boolean;
  gradesPublished: boolean;
  subjectEncryptedAtRest: boolean;
  windowOpen: boolean;
  prerequisitesSatisfied: boolean;
  prerequisiteExpression: string;
  myAttemptId: string | null;
  myAttemptStatus: AttemptStatus | null;
  myPublishedScore: number | null;
  serverNowUtc: string;
}

export interface CandidateQuestion {
  questionId: string;
  displayOrder: number;
  topic: string;
  difficulty: Difficulty;
  questionType: QuestionType;
  prompt: string;
  options: QuestionOption[];
  points: number;
}

export interface SavedAnswer {
  questionId: string;
  payload: Record<string, unknown>;
  clientSavedAt: string | null;
  serverReceivedAt: string;
  responseTimeMs: number;
  clientSequence: number;
}

export interface ExamAttemptSession {
  attemptId: string;
  examId: string;
  examTitle: string;
  examMode: ExamMode;
  status: AttemptStatus;
  gradingStatus: GradingStatus;
  decryptedSubjectInstructions: string;
  serverStartedAt: string;
  effectiveDeadlineAt: string;
  serverNowUtc: string;
  remainingSeconds: number;
  accommodationExtraSeconds: number;
  proctorGrantedExtraSeconds: number;
  questions: CandidateQuestion[];
  savedAnswers: Record<string, SavedAnswer>;
  autoScore: number | null;
  publishedFinalScore: number | null;
  maxScore: number;
}

export interface SaveAnswerPayload {
  questionId: string;
  payload: Record<string, unknown>;
  clientSavedAt: string;
  responseTimeMs: number;
  clientSequence: number;
}

export interface SaveAnswerAck {
  attemptId: string;
  bufferedCount: number;
  serverNowUtc: string;
  remainingSeconds: number;
  status: AttemptStatus;
}

export interface IncidentDto {
  id: string;
  attemptId: string;
  learnerId: string;
  learnerName: string;
  incidentType: IncidentType;
  severity: IncidentSeverity;
  details: string | null;
  clientTimestamp: string | null;
  serverTimestamp: string;
}

export interface AnnouncementDto {
  id: string;
  examId: string;
  proctorId: string;
  message: string;
  createdAt: string;
}

export interface CandidateRadarRow {
  attemptId: string;
  learnerId: string;
  learnerName: string;
  learnerEmail: string;
  status: AttemptStatus;
  remainingSeconds: number;
  answeredCount: number;
  totalQuestions: number;
  proctorExtraMinutes: number;
  incidentCount: number;
  highSeverityIncidents: number;
  abnormalTimingCount: number;
  maxSimilarityScore: number;
  mostSimilarLearnerName: string | null;
  riskScore: number;
  riskLevel: RiskLevel;
  lastActivityAt: string;
}

export interface ProctorRoomSnapshot {
  examId: string;
  examTitle: string;
  serverNowUtc: string;
  totalCandidates: number;
  activeCandidates: number;
  redAlertsCount: number;
  amberAlertsCount: number;
  candidates: CandidateRadarRow[];
  recentIncidents: IncidentDto[];
  announcements: AnnouncementDto[];
}

export interface GradingReviewDto {
  id: string;
  graderId: string;
  slot: GraderRoleSlot;
  awardedScore: number;
  rubricNotes: string | null;
  createdAt: string;
}

export interface RectificationDto {
  id: string;
  attemptId: string;
  examId: string;
  learnerId: string;
  learnerName: string;
  oldScore: number;
  newScore: number;
  reason: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface SubmissionGradeRow {
  attemptId: string;
  learnerId: string;
  learnerName: string;
  learnerEmail: string;
  attemptStatus: AttemptStatus;
  gradingStatus: GradingStatus;
  autoScore: number | null;
  finalScore: number | null;
  maxScore: number;
  gradesPublished: boolean;
  reviews: GradingReviewDto[];
  rectifications: RectificationDto[];
}

export interface GradeFormulaDto {
  courseId: string;
  examWeight: number;
  assignmentWeight: number;
  participationWeight: number;
}
