package com.eduflow.exam.service;

import com.eduflow.exam.domain.QuestionBankItem;
import com.eduflow.exam.domain.QuestionType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;

class AutoGraderServiceTest {

    private final AutoGraderService grader = new AutoGraderService(new ObjectMapper());

    @Test
    @DisplayName("Grades SINGLE_CHOICE and TRUE_FALSE deterministically")
    void gradesSingleChoiceAndTrueFalse() {
        QuestionBankItem sc = item(QuestionType.SINGLE_CHOICE, "{\"correctOptionId\":\"a\"}", 4.0);
        assertThat(grader.gradeAnswer(sc, "{\"selectedOptionId\":\"A\"}")).isEqualTo(4.0);
        assertThat(grader.gradeAnswer(sc, "{\"selectedOptionId\":\"b\"}")).isEqualTo(0.0);

        QuestionBankItem tf = item(QuestionType.TRUE_FALSE, "{\"correctOptionId\":\"true\"}", 2.0);
        assertThat(grader.gradeAnswer(tf, "{\"selectedOptionId\":\"true\"}")).isEqualTo(2.0);
    }

    @Test
    @DisplayName("Grades MULTIPLE_CHOICE requiring exact option set")
    void gradesMultipleChoice() {
        QuestionBankItem mc = item(QuestionType.MULTIPLE_CHOICE, "{\"correctOptionIds\":[\"m1\",\"m2\"]}", 5.0);
        assertThat(grader.gradeAnswer(mc, "{\"selectedOptionIds\":[\"m2\",\"m1\"]}")).isEqualTo(5.0);
        assertThat(grader.gradeAnswer(mc, "{\"selectedOptionIds\":[\"m1\"]}")).isEqualTo(0.0);
    }

    @Test
    @DisplayName("Grades FILL_IN_BLANK case-insensitively and trims whitespace")
    void gradesFillInBlank() {
        QuestionBankItem fib = item(QuestionType.FILL_IN_BLANK, "{\"acceptedAnswers\":[\"fifo\",\"first-in-first-out\"]}", 3.0);
        assertThat(grader.gradeAnswer(fib, "{\"text\":\"  FIFO  \"}")).isEqualTo(3.0);
        assertThat(grader.gradeAnswer(fib, "{\"text\":\"lifo\"}")).isEqualTo(0.0);
    }

    @Test
    @DisplayName("Grades MATCHING proportionally with partial credit")
    void gradesMatchingPartialCredit() {
        QuestionBankItem m = item(QuestionType.MATCHING, "{\"pairs\":{\"A\":\"1\",\"B\":\"2\",\"C\":\"3\",\"D\":\"4\"}}", 4.0);
        assertThat(grader.gradeAnswer(m, "{\"pairs\":{\"A\":\"1\",\"B\":\"2\",\"C\":\"wrong\",\"D\":\"4\"}}")).isEqualTo(3.0);
    }

    @Test
    @DisplayName("Returns null for manual question types (FREE_TEXT, CODE, FILE_UPLOAD)")
    void returnsNullForManualTypes() {
        QuestionBankItem free = item(QuestionType.FREE_TEXT, "{}", 5.0);
        assertThat(grader.gradeAnswer(free, "{\"text\":\"explanation\"}")).isNull();
    }

    private QuestionBankItem item(QuestionType type, String answerKeyJson, double points) {
        QuestionBankItem q = new QuestionBankItem();
        q.setQuestionType(type);
        q.setAnswerKeyJson(answerKeyJson);
        q.setPoints(points);
        return q;
    }
}
