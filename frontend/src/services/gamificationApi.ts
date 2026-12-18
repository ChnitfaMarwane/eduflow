import type { UiSkin } from '../context/ThemeModeContext';
import type {
  BossBattleStart,
  BossBattleSubmitResult,
  CourseAdventureMap,
  CourseLeaderboardResponse,
  DailyQuest,
  HeartbeatResponse,
  LeaderboardResponse,
  PlayerProfile,
  QuickRecap,
  QuickRecapAnswerResponse,
  RewardClaimResponse,
  RewardsStatus,
} from '../types/gamification';
import { apiRequest } from './apiClient';

export const gamificationApi = {
  getProfile(): Promise<PlayerProfile> {
    return apiRequest<PlayerProfile>('/api/v1/gamification/profile');
  },

  updatePreferences(payload: { uiSkin?: UiSkin; avatarId?: string }): Promise<PlayerProfile> {
    return apiRequest<PlayerProfile>('/api/v1/gamification/profile/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getLeaderboard(tier = 'ALL', limit = 15): Promise<LeaderboardResponse> {
    const params = new URLSearchParams({ tier, limit: String(limit) });
    return apiRequest<LeaderboardResponse>(`/api/v1/gamification/leaderboard?${params.toString()}`);
  },

  getCourseLeaderboard(courseId: string, limit = 15): Promise<CourseLeaderboardResponse> {
    const params = new URLSearchParams({ limit: String(limit) });
    return apiRequest<CourseLeaderboardResponse>(
      `/api/v1/gamification/courses/${courseId}/leaderboard?${params.toString()}`
    );
  },

  getRewardsStatus(): Promise<RewardsStatus> {
    return apiRequest<RewardsStatus>('/api/v1/gamification/rewards/status');
  },

  claimDailyLogin(): Promise<RewardClaimResponse> {
    return apiRequest<RewardClaimResponse>('/api/v1/gamification/rewards/daily-login', {
      method: 'POST',
    });
  },

  claimActiveHour(): Promise<RewardClaimResponse> {
    return apiRequest<RewardClaimResponse>('/api/v1/gamification/rewards/active-hour', {
      method: 'POST',
    });
  },

  sendHeartbeat(visible: boolean, recentlyInteracted: boolean): Promise<HeartbeatResponse> {
    return apiRequest<HeartbeatResponse>('/api/v1/gamification/heartbeat', {
      method: 'POST',
      body: JSON.stringify({ visible, recentlyInteracted }),
    });
  },

  listQuests(): Promise<DailyQuest[]> {
    return apiRequest<DailyQuest[]>('/api/v1/gamification/quests');
  },

  claimQuest(questId: string): Promise<RewardClaimResponse> {
    return apiRequest<RewardClaimResponse>(`/api/v1/gamification/quests/${questId}/claim`, {
      method: 'POST',
    });
  },

  getQuickRecap(): Promise<QuickRecap> {
    return apiRequest<QuickRecap>('/api/v1/gamification/recap');
  },

  submitQuickRecapAnswer(lessonId: string, selectedOptionId: string): Promise<QuickRecapAnswerResponse> {
    return apiRequest<QuickRecapAnswerResponse>('/api/v1/gamification/recap/answer', {
      method: 'POST',
      body: JSON.stringify({ lessonId, selectedOptionId }),
    });
  },

  getCourseAdventureMap(courseId: string): Promise<CourseAdventureMap> {
    return apiRequest<CourseAdventureMap>(`/api/v1/gamification/courses/${courseId}/adventure-map`);
  },

  startBossBattle(bossId: string, forceAmbush?: boolean): Promise<BossBattleStart> {
    const qs = forceAmbush !== undefined ? `?forceAmbush=${String(forceAmbush)}` : '';
    return apiRequest<BossBattleStart>(`/api/v1/gamification/bosses/${bossId}/start${qs}`, {
      method: 'POST',
    });
  },

  submitBossBattle(
    bossId: string,
    payload: {
      answers: Record<string, string>;
      ambushQuestionId?: string | null;
      ambushSelectedOptionId?: string | null;
      answerHistory?: Array<{ questionId: string; optionId: string; ambush: boolean }>;
    }
  ): Promise<BossBattleSubmitResult> {
    return apiRequest<BossBattleSubmitResult>(`/api/v1/gamification/bosses/${bossId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  checkBossStrike(
    bossId: string,
    payload: { questionId: string; optionId: string; ambush: boolean; potionReady?: boolean }
  ): Promise<{ correct: boolean; bossDamage: number; playerDamage: number; healAmount: number }> {
    return apiRequest<{ correct: boolean; bossDamage: number; playerDamage: number; healAmount: number }>(
      `/api/v1/gamification/bosses/${bossId}/check-strike`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
};
