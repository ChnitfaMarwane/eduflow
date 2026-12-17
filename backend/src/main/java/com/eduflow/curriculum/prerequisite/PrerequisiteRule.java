package com.eduflow.curriculum.prerequisite;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;

import java.time.Instant;
import java.util.List;

/**
 * Recursive AST for arbitrary compound prerequisite expressions such as:
 *   A AND (B OR C)
 *   A AND (B OR (C AND NOT D))
 * References stable activity keys (stableKey) to remain consistent across curriculum versions.
 */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "type")
@JsonSubTypes({
        @JsonSubTypes.Type(value = PrerequisiteRule.AndRule.class, name = "AND"),
        @JsonSubTypes.Type(value = PrerequisiteRule.OrRule.class, name = "OR"),
        @JsonSubTypes.Type(value = PrerequisiteRule.NotRule.class, name = "NOT"),
        @JsonSubTypes.Type(value = PrerequisiteRule.ActivityCompletedRule.class, name = "ACTIVITY_COMPLETED"),
        @JsonSubTypes.Type(value = PrerequisiteRule.MinScoreRule.class, name = "MIN_SCORE"),
        @JsonSubTypes.Type(value = PrerequisiteRule.UnlockDateRule.class, name = "UNLOCK_DATE")
})
public sealed interface PrerequisiteRule permits
        PrerequisiteRule.AndRule,
        PrerequisiteRule.OrRule,
        PrerequisiteRule.NotRule,
        PrerequisiteRule.ActivityCompletedRule,
        PrerequisiteRule.MinScoreRule,
        PrerequisiteRule.UnlockDateRule {

    record AndRule(List<PrerequisiteRule> rules) implements PrerequisiteRule {
    }

    record OrRule(List<PrerequisiteRule> rules) implements PrerequisiteRule {
    }

    record NotRule(PrerequisiteRule rule) implements PrerequisiteRule {
    }

    record ActivityCompletedRule(String targetKey, String label) implements PrerequisiteRule {
    }

    record MinScoreRule(String targetKey, double minScore, String label) implements PrerequisiteRule {
    }

    record UnlockDateRule(Instant unlockAt, String label) implements PrerequisiteRule {
    }
}
