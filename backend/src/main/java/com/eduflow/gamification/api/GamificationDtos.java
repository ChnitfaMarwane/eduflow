package com.eduflow.gamification.api;

import com.eduflow.curriculum.domain.CompletionSource;
import com.eduflow.curriculum.domain.LessonType;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.gamification.domain.BossType;
import com.eduflow.gamification.domain.QuestType;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.domain.UiSkin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class GamificationDtos {

    private GamificationDtos() {
    }

    public record PlayerProfileResponse(
            UUID userId,
            String fullName,
            UiSkin uiSkin,
            long xp,
            int level,
            long currentLevelFloorXp,
            long nextLevelXp,
            RankTier rankTier,
            String avatarId,
            int coins,
            List<String> badges,
            int leaderboardRank,
            int loginStreak,
            int longestStreak,
            int cycleDay
    ) {
    }

    public record UpdatePlayerPreferencesRequest(
            UiSkin uiSkin,
            String avatarId
    ) {
    }

    public record LeaderboardEntryResponse(
            int rank,
            UUID userId,
            String fullName,
            String avatarId,
            long xp,
            int level,
            RankTier rankTier,
            boolean isCurrentUser
    ) {
    }

    public record LeaderboardResponse(
            String tierFilter,
            int myRank,
            long myXp,
            RankTier myRankTier,
            List<LeaderboardEntryResponse> entries
    ) {
    }

    public record CourseLeaderboardResponse(
            UUID courseId,
            String courseCode,
            String courseTitle,
            int myRank,
            long myCourseXp,
            List<LeaderboardEntryResponse> entries
    ) {
    }

    public record DailyCycleRewardItem(
            int day,
            int xp,
            int coins,
            String badge,
            boolean megaChest,
            boolean claimed,
            boolean current
    ) {
    }

    public record RewardsStatusResponse(
            LocalDate todayUtc,
            boolean dailyLoginClaimed,
            int dailyLoginXp,
            int dailyLoginCoins,
            String dailyLoginBadge,
            int loginStreak,
            int longestStreak,
            int cycleDay,
            List<DailyCycleRewardItem> cycleRewards,
            int activeMinutesToday,
            int activeHourTargetMinutes,
            boolean activeHourUnlocked,
            boolean activeHourClaimed,
            int activeHourXp,
            int activeHourCoins
    ) {
    }

    public record RewardClaimResponse(
            String rewardKind,
            int xpAwarded,
            int coinsAwarded,
            PlayerProfileResponse profile,
            RewardsStatusResponse rewardsStatus
    ) {
    }

    public record HeartbeatRequest(
            boolean visible,
            boolean recentlyInteracted
    ) {
    }

    public record HeartbeatResponse(
            boolean recorded,
            int activeMinutesToday,
            int activeHourTargetMinutes,
            boolean activeHourUnlocked
    ) {
    }

    public record DailyQuestResponse(
            UUID id,
            LocalDate questDate,
            UUID courseId,
            String courseCode,
            String title,
            String description,
            QuestType questType,
            int targetCount,
            int currentCount,
            int xpReward,
            int coinsReward,
            boolean completed,
            boolean claimed
    ) {
    }

    public record QuickRecapOption(
            String id,
            String text
    ) {
    }

    public record QuickRecapResponse(
            boolean available,
            UUID lessonId,
            String lessonTitle,
            String courseCode,
            String courseTitle,
            String courseLanguage,
            List<String> keyTakeaways,
            String questionPrompt,
            List<QuickRecapOption> options,
            int bonusXp
    ) {
    }

    public record QuickRecapAnswerRequest(
            @NotNull UUID lessonId,
            @NotBlank String selectedOptionId
    ) {
    }

    public record QuickRecapAnswerResponse(
            boolean correct,
            String correctOptionId,
            int xpAwarded,
            int coinsAwarded,
            PlayerProfileResponse profile
    ) {
    }

    // --- Boss Question Storage & Wire Models ---

    public record BossQuestionOption(
            String id,
            String text
    ) {
    }

    public record StoredBossQuestion(
            String id,
            String prompt,
            List<BossQuestionOption> options,
            String correctOptionId,
            String difficulty,
            String explanation
    ) {
    }

    public record BossQuestionView(
            String id,
            String prompt,
            List<BossQuestionOption> options,
            String difficulty,
            boolean ambushCritical
    ) {
    }

    public record AdventureLessonNode(
            UUID id,
            String stableKey,
            String title,
            String contentMarkdown,
            LessonType lessonType,
            int estimatedMinutes,
            int videoDurationSeconds,
            List<String> keyTakeaways,
            int orderIndex,
            ProgressStatus status,
            CompletionSource completionSource,
            int cumulativeActiveSeconds,
            int videoResumePositionSeconds,
            Double scorePercentage,
            Instant completedAt
    ) {
    }

    public record BossSummaryNode(
            UUID bossId,
            BossType bossType,
            UUID moduleId,
            String title,
            String subtitle,
            String themeKey,
            String avatarEmoji,
            int maxHp,
            int passThresholdPct,
            int xpReward,
            int fastTrackBonusXp,
            int coinsReward,
            int questionCount,
            boolean unlocked,
            boolean defeated,
            Double bestScorePct,
            int remainingUncompletedLessons
    ) {
    }

    public record AdventureChapterNode(
            UUID moduleId,
            String stableKey,
            String title,
            String description,
            int orderIndex,
            boolean unlocked,
            boolean bossDefeated,
            int completedLessonsCount,
            int totalLessonsCount,
            List<AdventureLessonNode> lessons,
            BossSummaryNode chapterBoss
    ) {
    }

    public record CourseAdventureMapResponse(
            UUID courseId,
            String courseCode,
            String courseTitle,
            String courseDescription,
            String courseLanguage,
            boolean gamificationEnabled,
            boolean ambushEnabled,
            int totalChapters,
            int defeatedChapterBosses,
            int totalLessons,
            int completedLessons,
            double progressPercentage,
            List<AdventureChapterNode> chapters,
            BossSummaryNode finalBoss
    ) {
    }

    public record BossBattleStartResponse(
            UUID bossId,
            BossType bossType,
            UUID courseId,
            UUID moduleId,
            String title,
            String subtitle,
            String themeKey,
            String avatarEmoji,
            int maxHp,
            int passThresholdPct,
            int xpReward,
            int fastTrackBonusXp,
            int coinsReward,
            int remainingUncompletedLessons,
            boolean ambushTriggered,
            List<BossQuestionView> questions,
            BossQuestionView ambushQuestion
    ) {
    }

    public record BossAnswerTurn(
            String questionId,
            String optionId,
            boolean ambush
    ) {
    }

    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
    public record BossBattleSubmitRequest(
            @NotNull Map<String, String> answers,
            String ambushQuestionId,
            String ambushSelectedOptionId,
            List<BossAnswerTurn> answerHistory
    ) {
        public BossBattleSubmitRequest(
                Map<String, String> answers,
                String ambushQuestionId,
                String ambushSelectedOptionId
        ) {
            this(answers, ambushQuestionId, ambushSelectedOptionId, null);
        }
    }

    public record BossQuestionFeedback(
            String questionId,
            boolean correct,
            String correctOptionId,
            String explanation
    ) {
    }

    public record BossBattleSubmitResponse(
            UUID attemptId,
            UUID bossId,
            BossType bossType,
            boolean victory,
            double scorePercentage,
            int correctCount,
            int totalQuestions,
            int passThresholdPct,
            boolean fastTrackSkip,
            int skippedLessonsCount,
            List<UUID> autoCompletedLessonIds,
            UUID unlockedNextModuleId,
            String unlockedNextModuleTitle,
            boolean unlockedFinalBoss,
            boolean ambushTriggered,
            boolean ambushCorrect,
            int xpAwarded,
            int coinsAwarded,
            List<BossQuestionFeedback> feedback,
            PlayerProfileResponse profile
    ) {
    }
}
