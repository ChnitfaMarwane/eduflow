export type Role = 'LEARNER' | 'INSTRUCTOR' | 'PEDAGOGICAL_MANAGER' | 'PROCTOR' | 'ADMIN';
export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type EnrollmentStatus = 'ACTIVE' | 'WAITLISTED' | 'COMPLETED' | 'DROPPED';
export type ProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type LessonType = 'ARTICLE' | 'VIDEO' | 'QUIZ' | 'PRACTICE';

export interface UserProfile {
  id: string;
  establishmentId: string;
  establishmentCode: string;
  establishmentName: string;
  email: string;
  fullName: string;
  role: Role;
  preferredLanguage: 'en' | 'fr';
  createdAt: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserProfile;
}

export interface GamificationConfig {
  enabled: boolean;
  xpEnabled: boolean;
  leaguesEnabled: boolean;
  dailyQuestsEnabled: boolean;
  badgesEnabled: boolean;
  ambushQuestionsEnabled: boolean;
}

export interface ClauseResult {
  type: string;
  targetKey: string | null;
  label: string;
  satisfied: boolean;
  detail: string;
}

export interface PrerequisiteEvaluationResult {
  satisfied: boolean;
  expression: string;
  referencedTargets: string[];
  clauses: ClauseResult[];
}

export interface CurriculumSummary {
  id: string;
  stableKey: string;
  versionNumber: number;
  title: string;
  description: string | null;
  publicationStatus: PublicationStatus;
  publishedAt: string | null;
  semesterCount: number;
  courseCount: number;
}

export interface CourseSummary {
  id: string;
  semesterId: string | null;
  semesterTitle: string | null;
  stableKey: string;
  versionNumber: number;
  code: string;
  title: string;
  description: string | null;
  language: string;
  publicationStatus: PublicationStatus;
  maxCapacity: number | null;
  activeEnrollments: number;
  waitlistedCount: number;
  accessCode: string | null;
  gamificationConfig: GamificationConfig;
  prerequisiteStatus: PrerequisiteEvaluationResult;
  myEnrollmentStatus: EnrollmentStatus | null;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
}

export interface LessonProgress {
  lessonId: string;
  lessonStableKey: string;
  status: ProgressStatus;
  cumulativeActiveSeconds: number;
  videoResumePositionSeconds: number;
  scorePercentage: number | null;
  completedAt: string | null;
}

export interface LessonDetail {
  id: string;
  stableKey: string;
  title: string;
  contentMarkdown: string;
  lessonType: LessonType;
  estimatedMinutes: number;
  videoDurationSeconds: number;
  keyTakeaways: string[];
  orderIndex: number;
  prerequisiteStatus: PrerequisiteEvaluationResult;
  progress: LessonProgress;
}

export interface ModuleDetail {
  id: string;
  stableKey: string;
  title: string;
  description: string | null;
  orderIndex: number;
  prerequisiteStatus: PrerequisiteEvaluationResult;
  lessons: LessonDetail[];
}

export interface CourseDetail {
  course: CourseSummary;
  modules: ModuleDetail[];
}

export interface SkillTreeNodeData {
  courseId: string;
  stableKey: string;
  code: string;
  title: string;
  language: string;
  semesterId: string | null;
  semesterTitle: string;
  semesterOrder: number;
  publicationStatus: PublicationStatus;
  gamificationConfig: GamificationConfig;
  state: 'COMPLETED' | 'UNLOCKED' | 'LOCKED';
  progressPercentage: number;
  completedLessons: number;
  totalLessons: number;
  enrollmentStatus: EnrollmentStatus | null;
  prerequisiteStatus: PrerequisiteEvaluationResult;
}

export interface SkillTreeEdgeData {
  id: string;
  sourceStableKey: string;
  targetStableKey: string;
  satisfied: boolean;
}

export interface SkillTreeResponse {
  curriculum: CurriculumSummary;
  nodes: SkillTreeNodeData[];
  edges: SkillTreeEdgeData[];
}

export interface StudentGroup {
  id: string;
  code: string;
  name: string;
  academicYear: string;
  memberCount: number;
}

export interface GroupMember {
  learnerId: string;
  email: string;
  fullName: string;
  preferredLanguage: string;
  joinedAt: string;
}

export interface GroupMembersDetail {
  group: StudentGroup;
  members: GroupMember[];
}

export interface BulkCsvEnrollmentResult {
  courseId: string;
  groupId: string;
  enrolledCount: number;
  waitlistedCount: number;
  alreadyEnrolledCount: number;
  createdLearnersCount: number;
  errors: string[];
}
