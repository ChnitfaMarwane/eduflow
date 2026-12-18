package com.eduflow.gamification.api;

import com.eduflow.gamification.api.GamificationDtos.StoredBossQuestion;
import com.eduflow.gamification.domain.BossType;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.UUID;

/**
 * Wire models for Professor Boss Authoring and the live Boss Strike Check.
 */
public final class BossAuthoringDtos {

    private BossAuthoringDtos() {
    }

    /**
     * Full boss representation for authors (includes correct answers — never exposed to learners).
     */
    public record BossDetailResponse(
            UUID id,
            UUID courseId,
            UUID moduleId,
            BossType bossType,
            String title,
            String subtitle,
            String themeKey,
            String avatarEmoji,
            int maxHp,
            int passThresholdPct,
            int xpReward,
            int fastTrackBonusXp,
            int coinsReward,
            List<StoredBossQuestion> questions,
            List<StoredBossQuestion> ambushQuestions
    ) {
    }

    /**
     * Tolerant authoring input for a question. Accepts either:
     * <ul>
     *   <li>{@code options} as plain strings plus {@code correctIndex}, or</li>
     *   <li>{@code options} as {@code {id,text}} objects plus {@code correctOptionId}.</li>
     * </ul>
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record BossQuestionInput(
            String id,
            String prompt,
            List<Object> options,
            String correctOptionId,
            Integer correctIndex,
            String difficulty,
            String explanation
    ) {
    }

    /**
     * Upsert body for a Chapter Boss / Final Boss. Every field is optional on update.
     */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record UpsertBossRequest(
            String title,
            String subtitle,
            String themeKey,
            String avatarEmoji,
            Integer maxHp,
            Integer passThresholdPct,
            Integer xpReward,
            Integer fastTrackBonusXp,
            Integer coinsReward,
            List<BossQuestionInput> questions,
            List<BossQuestionInput> ambushQuestions
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record BossStrikeCheckRequest(
            @NotBlank String questionId,
            @NotBlank String optionId,
            boolean ambush,
            boolean potionReady
    ) {
        public BossStrikeCheckRequest(String questionId, String optionId, boolean ambush) {
            this(questionId, optionId, ambush, false);
        }
    }

    /**
     * Live combat outcome used for damage / heal animations. Never leaks the correct option id.
     */
    public record BossStrikeCheckResponse(
            boolean correct,
            int bossDamage,
            int playerDamage,
            int healAmount
    ) {
    }
}
