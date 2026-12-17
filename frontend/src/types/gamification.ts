import type { LessonType, ProgressStatus } from './eduflow';
import type { UiSkin } from '../context/ThemeModeContext';

export type RankTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND';
export type BossType = 'CHAPTER_BOSS' | 'FINAL_BOSS';
export type QuestType =
  | 'COMPLETE_LESSON'
  | 'DEFEAT_BOSS'
  | 'ACTIVE_MINUTES'
  | 'QUICK_RECAP'
  | 'PRACTICE_QUESTIONS';
export type CompletionSource = 'STANDARD' | 'COMPLETED_BY_BOSS_SKIP';

export interface PlayerProfile {
  userId: string;
  fullName: string;
  uiSkin: UiSkin;
  xp: number;
  level: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  rankTier: RankTier;
  avatarId: string;
  coins: number;
  badges: string[];
  leaderboardRank: number;
  loginStreak: number;
  longestStreak: number;
  cycleDay: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  fullName: string;
  avatarId: string;
  xp: number;
  level: number;
  rankTier: RankTier;
  isCurrentUser: boolean;
}

export interface LeaderboardResponse {
  tierFilter: string;
  myRank: number;
  myXp: number;
  myRankTier: RankTier;
  entries: LeaderboardEntry[];
}

export interface CourseLeaderboardResponse {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  myRank: number;
  myCourseXp: number;
  entries: LeaderboardEntry[];
}

export interface DailyCycleRewardItem {
  day: number;
  xp: number;
  coins: number;
  badge: string | null;
  megaChest: boolean;
  claimed: boolean;
  current: boolean;
}

export interface RewardsStatus {
  todayUtc: string;
  dailyLoginClaimed: boolean;
  dailyLoginXp: number;
  dailyLoginCoins: number;
  dailyLoginBadge: string | null;
  loginStreak: number;
  longestStreak: number;
  cycleDay: number;
  cycleRewards: DailyCycleRewardItem[];
  activeMinutesToday: number;
  activeHourTargetMinutes: number;
  activeHourUnlocked: boolean;
  activeHourClaimed: boolean;
  activeHourXp: number;
  activeHourCoins: number;
}

export interface RewardClaimResponse {
  rewardKind: string;
  xpAwarded: number;
  coinsAwarded: number;
  profile: PlayerProfile;
  rewardsStatus: RewardsStatus;
}

export interface HeartbeatResponse {
  recorded: boolean;
  activeMinutesToday: number;
  activeHourTargetMinutes: number;
  activeHourUnlocked: boolean;
}

export interface DailyQuest {
  id: string;
  questDate: string;
  courseId: string | null;
  courseCode: string | null;
  title: string;
  description: string | null;
  questType: QuestType;
  targetCount: number;
  currentCount: number;
  xpReward: number;
  coinsReward: number;
  completed: boolean;
  claimed: boolean;
}

export interface QuickRecapOption {
  id: string;
  text: string;
}

export interface QuickRecap {
  available: boolean;
  lessonId: string | null;
  lessonTitle: string | null;
  courseCode: string | null;
  courseTitle: string | null;
  courseLanguage: string;
  keyTakeaways: string[];
  questionPrompt: string | null;
  options: QuickRecapOption[];
  bonusXp: number;
}

export interface QuickRecapAnswerResponse {
  correct: boolean;
  correctOptionId: string;
  xpAwarded: number;
  coinsAwarded: number;
  profile: PlayerProfile;
}

export interface BossQuestionOption {
  id: string;
  text: string;
}

export interface BossQuestionView {
  id: string;
  prompt: string;
  options: BossQuestionOption[];
  difficulty: string;
  ambushCritical: boolean;
}

export interface AdventureLessonNode {
  id: string;
  stableKey: string;
  title: string;
  contentMarkdown: string;
  lessonType: LessonType;
  estimatedMinutes: number;
  videoDurationSeconds: number;
  keyTakeaways: string[];
  orderIndex: number;
  status: ProgressStatus;
  completionSource: CompletionSource;
  cumulativeActiveSeconds: number;
  videoResumePositionSeconds: number;
  scorePercentage: number | null;
  completedAt: string | null;
}

export interface BossSummaryNode {
  bossId: string;
  bossType: BossType;
  moduleId: string | null;
  title: string;
  subtitle: string | null;
  themeKey: string;
  avatarEmoji: string;
  maxHp: number;
  passThresholdPct: number;
  xpReward: number;
  fastTrackBonusXp: number;
  coinsReward: number;
  questionCount: number;
  unlocked: boolean;
  defeated: boolean;
  bestScorePct: number | null;
  remainingUncompletedLessons: number;
}

export interface AdventureChapterNode {
  moduleId: string;
  stableKey: string;
  title: string;
  description: string | null;
  orderIndex: number;
  unlocked: boolean;
  bossDefeated: boolean;
  completedLessonsCount: number;
  totalLessonsCount: number;
  lessons: AdventureLessonNode[];
  chapterBoss: BossSummaryNode | null;
}

export interface CourseAdventureMap {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  courseDescription: string | null;
  courseLanguage: string;
  gamificationEnabled: boolean;
  ambushEnabled: boolean;
  totalChapters: number;
  defeatedChapterBosses: number;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
  chapters: AdventureChapterNode[];
  finalBoss: BossSummaryNode | null;
}

export interface BossBattleStart {
  bossId: string;
  bossType: BossType;
  courseId: string;
  moduleId: string | null;
  title: string;
  subtitle: string | null;
  themeKey: string;
  avatarEmoji: string;
  maxHp: number;
  passThresholdPct: number;
  xpReward: number;
  fastTrackBonusXp: number;
  coinsReward: number;
  remainingUncompletedLessons: number;
  ambushTriggered: boolean;
  questions: BossQuestionView[];
  ambushQuestion: BossQuestionView | null;
}

export interface BossQuestionFeedback {
  questionId: string;
  correct: boolean;
  correctOptionId: string;
  explanation: string | null;
}

export interface BossBattleSubmitResult {
  attemptId: string;
  bossId: string;
  bossType: BossType;
  victory: boolean;
  scorePercentage: number;
  correctCount: number;
  totalQuestions: number;
  passThresholdPct: number;
  fastTrackSkip: boolean;
  skippedLessonsCount: number;
  autoCompletedLessonIds: string[];
  unlockedNextModuleId: string | null;
  unlockedNextModuleTitle: string | null;
  unlockedFinalBoss: boolean;
  ambushTriggered: boolean;
  ambushCorrect: boolean;
  xpAwarded: number;
  coinsAwarded: number;
  feedback: BossQuestionFeedback[];
  profile: PlayerProfile;
}
