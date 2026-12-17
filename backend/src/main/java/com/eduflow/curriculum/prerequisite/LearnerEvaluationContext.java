package com.eduflow.curriculum.prerequisite;

import java.time.Instant;
import java.util.Map;
import java.util.Set;

/**
 * Snapshot of a learner's achievements keyed by version-independent stableKeys,
 * evaluated against an authoritative server UTC timestamp.
 */
public record LearnerEvaluationContext(
        Set<String> completedTargetKeys,
        Map<String, Double> bestScoresByTargetKey,
        Instant authoritativeNow
) {
    public boolean isCompleted(String targetKey) {
        return targetKey != null && completedTargetKeys.contains(targetKey);
    }

    public Double bestScore(String targetKey) {
        return targetKey == null ? null : bestScoresByTargetKey.get(targetKey);
    }
}
