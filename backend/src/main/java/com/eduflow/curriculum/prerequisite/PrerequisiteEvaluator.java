package com.eduflow.curriculum.prerequisite;

import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluationResult.ClauseResult;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.ActivityCompletedRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.AndRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.MinScoreRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.NotRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.OrRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.UnlockDateRule;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Deterministic Compound Prerequisite Engine supporting arbitrary boolean trees
 * (AND, OR, NOT) over activity completion, minimum score, and authoritative unlock date.
 */
@Component
public class PrerequisiteEvaluator {

    private static final int MAX_DEPTH = 32;

    public PrerequisiteEvaluationResult evaluate(PrerequisiteRule rule, LearnerEvaluationContext context) {
        if (rule == null) {
            return PrerequisiteEvaluationResult.unlockedByDefault();
        }
        List<ClauseResult> clauses = new ArrayList<>();
        Set<String> targets = new LinkedHashSet<>();
        boolean satisfied = evalNode(rule, context, clauses, targets, 0);
        String expression = formatExpression(rule, 0);
        return new PrerequisiteEvaluationResult(
                satisfied,
                expression,
                List.copyOf(targets),
                List.copyOf(clauses)
        );
    }

    public Set<String> extractTargetKeys(PrerequisiteRule rule) {
        if (rule == null) {
            return Set.of();
        }
        Set<String> targets = new LinkedHashSet<>();
        collectTargets(rule, targets, 0);
        return Set.copyOf(targets);
    }

    private boolean evalNode(
            PrerequisiteRule rule,
            LearnerEvaluationContext context,
            List<ClauseResult> clauses,
            Set<String> targets,
            int depth
    ) {
        if (depth > MAX_DEPTH) {
            throw new IllegalArgumentException("Prerequisite expression exceeds maximum nesting depth of " + MAX_DEPTH);
        }

        return switch (rule) {
            case AndRule andRule -> {
                List<PrerequisiteRule> children = andRule.rules();
                if (children == null || children.isEmpty()) {
                    yield true;
                }
                boolean allSatisfied = true;
                // Evaluate all branches (no early exit) so UI receives full diagnostic breakdown
                for (PrerequisiteRule child : children) {
                    if (!evalNode(child, context, clauses, targets, depth + 1)) {
                        allSatisfied = false;
                    }
                }
                yield allSatisfied;
            }
            case OrRule orRule -> {
                List<PrerequisiteRule> children = orRule.rules();
                if (children == null || children.isEmpty()) {
                    yield true;
                }
                boolean anySatisfied = false;
                for (PrerequisiteRule child : children) {
                    if (evalNode(child, context, clauses, targets, depth + 1)) {
                        anySatisfied = true;
                    }
                }
                yield anySatisfied;
            }
            case NotRule notRule -> {
                if (notRule.rule() == null) {
                    yield true;
                }
                boolean inner = evalNode(notRule.rule(), context, clauses, targets, depth + 1);
                yield !inner;
            }
            case ActivityCompletedRule completedRule -> {
                if (completedRule.targetKey() != null) {
                    targets.add(completedRule.targetKey());
                }
                boolean done = context.isCompleted(completedRule.targetKey());
                String displayLabel = completedRule.label() != null && !completedRule.label().isBlank()
                        ? completedRule.label()
                        : completedRule.targetKey();
                clauses.add(new ClauseResult(
                        "ACTIVITY_COMPLETED",
                        completedRule.targetKey(),
                        displayLabel,
                        done,
                        done ? "Completed" : "Not completed yet"
                ));
                yield done;
            }
            case MinScoreRule minScoreRule -> {
                if (minScoreRule.targetKey() != null) {
                    targets.add(minScoreRule.targetKey());
                }
                Double actual = context.bestScore(minScoreRule.targetKey());
                boolean met = actual != null && actual >= minScoreRule.minScore();
                String displayLabel = minScoreRule.label() != null && !minScoreRule.label().isBlank()
                        ? minScoreRule.label()
                        : minScoreRule.targetKey();
                String detail = actual == null
                        ? "Required >= %.0f%% (no score yet)".formatted(minScoreRule.minScore())
                        : "Score %.1f%% (required >= %.0f%%)".formatted(actual, minScoreRule.minScore());
                clauses.add(new ClauseResult(
                        "MIN_SCORE",
                        minScoreRule.targetKey(),
                        displayLabel,
                        met,
                        detail
                ));
                yield met;
            }
            case UnlockDateRule unlockDateRule -> {
                boolean unlocked = unlockDateRule.unlockAt() == null
                        || !context.authoritativeNow().isBefore(unlockDateRule.unlockAt());
                String displayLabel = unlockDateRule.label() != null && !unlockDateRule.label().isBlank()
                        ? unlockDateRule.label()
                        : "Unlock Date";
                String detail = unlockDateRule.unlockAt() == null
                        ? "Always unlocked"
                        : (unlocked ? "Unlocked since " : "Unlocks at ") + unlockDateRule.unlockAt();
                clauses.add(new ClauseResult(
                        "UNLOCK_DATE",
                        null,
                        displayLabel,
                        unlocked,
                        detail
                ));
                yield unlocked;
            }
        };
    }

    private void collectTargets(PrerequisiteRule rule, Set<String> targets, int depth) {
        if (depth > MAX_DEPTH || rule == null) {
            return;
        }
        switch (rule) {
            case AndRule andRule -> {
                if (andRule.rules() != null) {
                    andRule.rules().forEach(r -> collectTargets(r, targets, depth + 1));
                }
            }
            case OrRule orRule -> {
                if (orRule.rules() != null) {
                    orRule.rules().forEach(r -> collectTargets(r, targets, depth + 1));
                }
            }
            case NotRule notRule -> collectTargets(notRule.rule(), targets, depth + 1);
            case ActivityCompletedRule completedRule -> {
                if (completedRule.targetKey() != null) {
                    targets.add(completedRule.targetKey());
                }
            }
            case MinScoreRule minScoreRule -> {
                if (minScoreRule.targetKey() != null) {
                    targets.add(minScoreRule.targetKey());
                }
            }
            case UnlockDateRule ignored -> {
            }
        }
    }

    private String formatExpression(PrerequisiteRule rule, int depth) {
        if (rule == null) {
            return "";
        }
        return switch (rule) {
            case AndRule andRule -> {
                String joined = andRule.rules() == null ? "" : andRule.rules().stream()
                        .map(r -> formatExpression(r, depth + 1))
                        .collect(Collectors.joining(" AND "));
                yield depth > 0 && andRule.rules() != null && andRule.rules().size() > 1
                        ? "(" + joined + ")"
                        : joined;
            }
            case OrRule orRule -> {
                String joined = orRule.rules() == null ? "" : orRule.rules().stream()
                        .map(r -> formatExpression(r, depth + 1))
                        .collect(Collectors.joining(" OR "));
                yield depth > 0 && orRule.rules() != null && orRule.rules().size() > 1
                        ? "(" + joined + ")"
                        : joined;
            }
            case NotRule notRule -> "NOT (" + formatExpression(notRule.rule(), depth + 1) + ")";
            case ActivityCompletedRule c -> c.targetKey();
            case MinScoreRule m -> "%s >= %.0f%%".formatted(m.targetKey(), m.minScore());
            case UnlockDateRule d -> "DATE >= %s".formatted(d.unlockAt());
        };
    }
}
