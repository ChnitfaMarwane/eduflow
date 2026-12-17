package com.eduflow.grading.api;

import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.exam.domain.GradingStatus;
import com.eduflow.grading.domain.GraderRoleSlot;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class GradingDtos {

    private GradingDtos() {
    }

    public record SubmitReviewRequest(
            @NotNull GraderRoleSlot slot,
            @DecimalMin("0.0") double awardedScore,
            String rubricNotes
    ) {
    }

    public record RectifyGradeRequest(
            @DecimalMin("0.0") double newScore,
            @NotBlank @Size(min = 5, max = 1000) String reason
    ) {
    }

    public record UpdateGradeFormulaRequest(
            @DecimalMin("0.0") @DecimalMax("1.0") double examWeight,
            @DecimalMin("0.0") @DecimalMax("1.0") double assignmentWeight,
            @DecimalMin("0.0") @DecimalMax("1.0") double participationWeight
    ) {
    }

    public record GradeFormulaResponse(
            UUID courseId,
            double examWeight,
            double assignmentWeight,
            double participationWeight
    ) {
    }

    public record GradingReviewResponse(
            UUID id,
            UUID graderId,
            GraderRoleSlot slot,
            double awardedScore,
            String rubricNotes,
            Instant createdAt
    ) {
    }

    public record RectificationResponse(
            UUID id,
            UUID attemptId,
            UUID examId,
            UUID learnerId,
            String learnerName,
            double oldScore,
            double newScore,
            String reason,
            UUID authorId,
            String authorName,
            Instant createdAt
    ) {
    }

    public record SubmissionGradeRow(
            UUID attemptId,
            UUID learnerId,
            String learnerName,
            String learnerEmail,
            AttemptStatus attemptStatus,
            GradingStatus gradingStatus,
            Double autoScore,
            Double finalScore,
            double maxScore,
            boolean gradesPublished,
            List<GradingReviewResponse> reviews,
            List<RectificationResponse> rectifications
    ) {
    }
}
