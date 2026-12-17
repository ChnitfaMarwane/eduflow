package com.eduflow.exam.api;

import com.eduflow.curriculum.prerequisite.PrerequisiteRule;
import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.exam.domain.Difficulty;
import com.eduflow.exam.domain.ExamMode;
import com.eduflow.exam.domain.GradingStatus;
import com.eduflow.exam.domain.QuestionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ExamDtos {

    private ExamDtos() {
    }

    public record SelectionPolicy(
            int easyCount,
            int mediumCount,
            int hardCount
    ) {
    }

    public record QuestionOption(
            String id,
            String text
    ) {
    }

    public record CreateQuestionRequest(
            @NotNull UUID courseId,
            @NotBlank String topic,
            @NotNull Difficulty difficulty,
            @NotNull QuestionType questionType,
            @NotBlank String prompt,
            List<QuestionOption> options,
            Map<String, Object> answerKey,
            String rubricText,
            @Min(1) double points
    ) {
    }

    public record QuestionBankResponse(
            UUID id,
            UUID courseId,
            String topic,
            Difficulty difficulty,
            QuestionType questionType,
            String prompt,
            List<QuestionOption> options,
            Map<String, Object> answerKey,
            String rubricText,
            double points
    ) {
    }

    public record CreateExamRequest(
            @NotNull UUID courseId,
            @NotBlank String title,
            String description,
            @NotNull ExamMode examMode,
            @NotNull Instant opensAt,
            @NotNull Instant closesAt,
            @Min(1) int durationMinutes,
            double maxScore,
            SelectionPolicy selectionPolicy,
            boolean shuffleQuestions,
            boolean shuffleOptions,
            String subjectInstructions,
            PrerequisiteRule prerequisiteRule,
            boolean doubleBlindEnabled
    ) {
    }

    public record ExamSummaryResponse(
            UUID id,
            UUID courseId,
            String courseCode,
            String courseTitle,
            String title,
            String description,
            ExamMode examMode,
            Instant opensAt,
            Instant closesAt,
            int durationMinutes,
            double maxScore,
            boolean published,
            boolean doubleBlindEnabled,
            boolean juryValidated,
            boolean gradesPublished,
            boolean subjectEncryptedAtRest,
            boolean windowOpen,
            boolean prerequisitesSatisfied,
            String prerequisiteExpression,
            UUID myAttemptId,
            AttemptStatus myAttemptStatus,
            Double myPublishedScore,
            Instant serverNowUtc
    ) {
    }

    public record CandidateQuestionDto(
            UUID questionId,
            int displayOrder,
            String topic,
            Difficulty difficulty,
            QuestionType questionType,
            String prompt,
            List<QuestionOption> options,
            double points
    ) {
    }

    public record SavedAnswerDto(
            UUID questionId,
            Map<String, Object> payload,
            Instant clientSavedAt,
            Instant serverReceivedAt,
            long responseTimeMs,
            long clientSequence
    ) {
    }

    public record ExamAttemptSessionResponse(
            UUID attemptId,
            UUID examId,
            String examTitle,
            ExamMode examMode,
            AttemptStatus status,
            GradingStatus gradingStatus,
            String decryptedSubjectInstructions,
            Instant serverStartedAt,
            Instant effectiveDeadlineAt,
            Instant serverNowUtc,
            long remainingSeconds,
            int accommodationExtraSeconds,
            int proctorGrantedExtraSeconds,
            List<CandidateQuestionDto> questions,
            Map<UUID, SavedAnswerDto> savedAnswers,
            Double autoScore,
            Double publishedFinalScore,
            double maxScore
    ) {
    }

    public record SaveAnswerRequest(
            @NotNull UUID questionId,
            @NotNull Map<String, Object> payload,
            Instant clientSavedAt,
            @Min(0) long responseTimeMs,
            @Min(0) long clientSequence
    ) {
    }

    public record BatchSaveAnswersRequest(
            @NotEmpty @Valid List<SaveAnswerRequest> answers
    ) {
    }

    public record SaveAnswerAckResponse(
            UUID attemptId,
            int bufferedCount,
            Instant serverNowUtc,
            long remainingSeconds,
            AttemptStatus status
    ) {
    }

    public record SetAccommodationRequest(
            @NotNull UUID learnerId,
            @Min(0) int extraMinutes,
            String reason
    ) {
    }

    public record AccommodationResponse(
            UUID id,
            UUID examId,
            UUID learnerId,
            int extraMinutes,
            String reason
    ) {
    }
}
