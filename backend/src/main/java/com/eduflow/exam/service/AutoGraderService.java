package com.eduflow.exam.service;

import com.eduflow.exam.domain.QuestionBankItem;
import com.eduflow.exam.domain.QuestionType;
import org.springframework.stereotype.Service;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.util.Collection;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Deterministic auto-grader for closed question types:
 * SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, FILL_IN_BLANK, MATCHING.
 */
@Service
public class AutoGraderService {

    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {
    };

    private final ObjectMapper objectMapper;

    public AutoGraderService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public Double gradeAnswer(QuestionBankItem question, String answerPayloadJson) {
        QuestionType type = question.getQuestionType();
        if (!type.isAutoGradable()) {
            return null;
        }
        if (answerPayloadJson == null || answerPayloadJson.isBlank()) {
            return 0.0;
        }

        Map<String, Object> key = parseMap(question.getAnswerKeyJson());
        Map<String, Object> answer = parseMap(answerPayloadJson);

        return switch (type) {
            case SINGLE_CHOICE, TRUE_FALSE -> {
                String expected = stringify(key.get("correctOptionId"));
                String actual = stringify(answer.get("selectedOptionId"));
                yield (!expected.isEmpty() && expected.equalsIgnoreCase(actual)) ? question.getPoints() : 0.0;
            }
            case MULTIPLE_CHOICE -> {
                Set<String> expected = toNormalizedSet(key.get("correctOptionIds"));
                Set<String> actual = toNormalizedSet(answer.get("selectedOptionIds"));
                if (expected.isEmpty()) {
                    yield 0.0;
                }
                yield expected.equals(actual) ? question.getPoints() : 0.0;
            }
            case FILL_IN_BLANK -> {
                Set<String> accepted = toNormalizedSet(key.get("acceptedAnswers"));
                String actual = stringify(answer.get("text"));
                yield (!actual.isEmpty() && accepted.contains(actual)) ? question.getPoints() : 0.0;
            }
            case MATCHING -> {
                Map<String, String> expectedPairs = toStringMap(key.get("pairs"));
                Map<String, String> actualPairs = toStringMap(answer.get("pairs"));
                if (expectedPairs.isEmpty()) {
                    yield 0.0;
                }
                long correctCount = expectedPairs.entrySet().stream()
                        .filter(e -> e.getValue().equalsIgnoreCase(actualPairs.getOrDefault(e.getKey(), "")))
                        .count();
                double ratio = (double) correctCount / expectedPairs.size();
                yield Math.round(question.getPoints() * ratio * 100.0) / 100.0;
            }
            default -> null;
        };
    }

    private Map<String, Object> parseMap(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        return objectMapper.readValue(json, MAP_TYPE);
    }

    private String stringify(Object val) {
        return val == null ? "" : String.valueOf(val).trim().toLowerCase(Locale.ROOT);
    }

    private Set<String> toNormalizedSet(Object val) {
        if (val instanceof Collection<?> col) {
            return col.stream().map(this::stringify).filter(s -> !s.isEmpty()).collect(Collectors.toSet());
        }
        return Set.of();
    }

    private Map<String, String> toStringMap(Object val) {
        if (val instanceof Map<?, ?> map) {
            return map.entrySet().stream().collect(Collectors.toMap(
                    e -> stringify(e.getKey()),
                    e -> stringify(e.getValue()),
                    (a, b) -> b
            ));
        }
        return Map.of();
    }
}
