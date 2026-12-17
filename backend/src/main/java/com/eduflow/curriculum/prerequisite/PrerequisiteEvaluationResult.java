package com.eduflow.curriculum.prerequisite;

import java.util.List;

public record PrerequisiteEvaluationResult(
        boolean satisfied,
        String expression,
        List<String> referencedTargets,
        List<ClauseResult> clauses
) {
    public static PrerequisiteEvaluationResult unlockedByDefault() {
        return new PrerequisiteEvaluationResult(true, "", List.of(), List.of());
    }

    public record ClauseResult(
            String type,
            String targetKey,
            String label,
            boolean satisfied,
            String detail
    ) {
    }
}
