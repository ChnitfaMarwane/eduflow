package com.eduflow.curriculum.prerequisite;

import com.eduflow.curriculum.prerequisite.PrerequisiteRule.ActivityCompletedRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.AndRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.MinScoreRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.NotRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.OrRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.UnlockDateRule;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PrerequisiteEvaluatorTest {

    private final PrerequisiteEvaluator evaluator = new PrerequisiteEvaluator();
    private final Instant fixedNow = Instant.parse("2026-06-01T12:00:00Z");

    @ParameterizedTest(name = "A={0}, B={1}, C={2} => A AND (B OR C) = {3}")
    @CsvSource({
            "false, false, false, false",
            "false, false, true,  false",
            "false, true,  false, false",
            "false, true,  true,  false",
            "true,  false, false, false",
            "true,  false, true,  true",
            "true,  true,  false, true",
            "true,  true,  true,  true"
    })
    @DisplayName("Full truth table for compound rule: A AND (B OR C)")
    void evaluatesCompoundAndOrTruthTable(boolean a, boolean b, boolean c, boolean expected) {
        PrerequisiteRule rule = new AndRule(List.of(
                new ActivityCompletedRule("A", "Course A"),
                new OrRule(List.of(
                        new ActivityCompletedRule("B", "Course B"),
                        new ActivityCompletedRule("C", "Course C")
                ))
        ));

        Set<String> completed = new HashSet<>();
        if (a) completed.add("A");
        if (b) completed.add("B");
        if (c) completed.add("C");

        PrerequisiteEvaluationResult result = evaluator.evaluate(
                rule,
                new LearnerEvaluationContext(completed, Map.of(), fixedNow)
        );

        assertThat(result.satisfied()).isEqualTo(expected);
        assertThat(result.expression()).isEqualTo("A AND (B OR C)");
        assertThat(result.referencedTargets()).containsExactly("A", "B", "C");
        assertThat(result.clauses()).hasSize(3);
    }

    @Test
    @DisplayName("Evaluates deeply nested rule combining MIN_SCORE, UNLOCK_DATE, and NOT")
    void evaluatesMinScoreUnlockDateAndNot() {
        PrerequisiteRule rule = new AndRule(List.of(
                new MinScoreRule("CS102", 75.0, "SQL Score >= 75%"),
                new UnlockDateRule(Instant.parse("2026-06-01T10:00:00Z"), "Window Open"),
                new NotRule(new ActivityCompletedRule("EXEMPT_TRACK", "Exempt Track"))
        ));

        // Passing score, unlocked date, not in exempt track => TRUE
        var passResult = evaluator.evaluate(
                rule,
                new LearnerEvaluationContext(Set.of(), Map.of("CS102", 82.5), fixedNow)
        );
        assertThat(passResult.satisfied()).isTrue();

        // Score below threshold => FALSE
        var lowScoreResult = evaluator.evaluate(
                rule,
                new LearnerEvaluationContext(Set.of(), Map.of("CS102", 74.9), fixedNow)
        );
        assertThat(lowScoreResult.satisfied()).isFalse();

        // Server clock before unlock date => FALSE
        var beforeDateResult = evaluator.evaluate(
                rule,
                new LearnerEvaluationContext(Set.of(), Map.of("CS102", 90.0), Instant.parse("2026-06-01T09:59:59Z"))
        );
        assertThat(beforeDateResult.satisfied()).isFalse();

        // NOT clause triggered => FALSE
        var negatedResult = evaluator.evaluate(
                rule,
                new LearnerEvaluationContext(Set.of("EXEMPT_TRACK"), Map.of("CS102", 90.0), fixedNow)
        );
        assertThat(negatedResult.satisfied()).isFalse();
    }

    @Test
    @DisplayName("Null rule is unlocked by default")
    void nullRuleIsUnlockedByDefault() {
        var result = evaluator.evaluate(null, new LearnerEvaluationContext(Set.of(), Map.of(), fixedNow));
        assertThat(result.satisfied()).isTrue();
        assertThat(result.clauses()).isEmpty();
    }

    @Test
    @DisplayName("Evaluates exact PL/SQL compound rule: (ALGO OR C OR JAVA OR PYTHON) AND SQL")
    void evaluatesExactPlSqlCompoundPrerequisite() {
        PrerequisiteRule plsqlRule = new AndRule(List.of(
                new OrRule(List.of(
                        new ActivityCompletedRule("ALGO101", "Algorithm Fundamentals"),
                        new ActivityCompletedRule("C101", "C - Programming Fundamentals"),
                        new ActivityCompletedRule("JAVA101", "Java - Programming Fundamentals"),
                        new ActivityCompletedRule("PY101", "Python - Programming Fundamentals")
                )),
                new ActivityCompletedRule("SQL101", "SQL")
        ));

        // Fresh learner (completed none) => LOCKED
        var fresh = evaluator.evaluate(plsqlRule, new LearnerEvaluationContext(Set.of(), Map.of(), fixedNow));
        assertThat(fresh.satisfied()).isFalse();
        assertThat(fresh.expression()).isEqualTo("(ALGO101 OR C101 OR JAVA101 OR PY101) AND SQL101");

        // Only SQL completed => LOCKED
        var sqlOnly = evaluator.evaluate(plsqlRule, new LearnerEvaluationContext(Set.of("SQL101"), Map.of(), fixedNow));
        assertThat(sqlOnly.satisfied()).isFalse();

        // Only Python completed (no SQL) => LOCKED
        var pyOnly = evaluator.evaluate(plsqlRule, new LearnerEvaluationContext(Set.of("PY101"), Map.of(), fixedNow));
        assertThat(pyOnly.satisfied()).isFalse();

        // Any 1 fundamentals + SQL => UNLOCKED
        assertThat(evaluator.evaluate(plsqlRule, new LearnerEvaluationContext(Set.of("ALGO101", "SQL101"), Map.of(), fixedNow)).satisfied()).isTrue();
        assertThat(evaluator.evaluate(plsqlRule, new LearnerEvaluationContext(Set.of("C101", "SQL101"), Map.of(), fixedNow)).satisfied()).isTrue();
        assertThat(evaluator.evaluate(plsqlRule, new LearnerEvaluationContext(Set.of("JAVA101", "SQL101"), Map.of(), fixedNow)).satisfied()).isTrue();
        assertThat(evaluator.evaluate(plsqlRule, new LearnerEvaluationContext(Set.of("PY101", "SQL101"), Map.of(), fixedNow)).satisfied()).isTrue();

        // Advanced learner (all 5 passed) => UNLOCKED
        var advanced = evaluator.evaluate(
                plsqlRule,
                new LearnerEvaluationContext(Set.of("ALGO101", "C101", "JAVA101", "PY101", "SQL101"), Map.of(), fixedNow)
        );
        assertThat(advanced.satisfied()).isTrue();
    }

    @Test
    @DisplayName("Guards against excessive nesting depth")
    void rejectsExcessiveNestingDepth() {
        PrerequisiteRule deep = new ActivityCompletedRule("A", "A");
        for (int i = 0; i < 40; i++) {
            deep = new NotRule(deep);
        }
        PrerequisiteRule finalRule = deep;
        assertThatThrownBy(() -> evaluator.evaluate(finalRule, new LearnerEvaluationContext(Set.of(), Map.of(), fixedNow)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("maximum nesting depth");
    }
}
