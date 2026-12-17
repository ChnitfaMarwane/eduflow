package com.eduflow.curriculum.api;

import com.eduflow.curriculum.domain.CompletionSource;
import com.eduflow.curriculum.domain.EnrollmentSource;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.domain.LessonType;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.domain.PublicationStatus;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluationResult;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class CurriculumDtos {

    private CurriculumDtos() {
    }

    public record CurriculumSummaryResponse(
            UUID id,
            String stableKey,
            int versionNumber,
            String title,
            String description,
            PublicationStatus publicationStatus,
            Instant publishedAt,
            int semesterCount,
            int courseCount
    ) {
    }

    public record CreateCurriculumRequest(
            @NotBlank @Size(max = 100) String stableKey,
            @NotBlank @Size(max = 255) String title,
            String description
    ) {
    }

    public record CreateCourseRequest(
            UUID semesterId,
            @NotBlank @Size(max = 100) String stableKey,
            @NotBlank @Size(max = 64) String code,
            @NotBlank @Size(max = 255) String title,
            String description,
            @NotBlank @Size(max = 16) String language,
            Integer maxCapacity,
            String accessCode,
            GamificationConfig gamificationConfig,
            PrerequisiteRule prerequisiteRule
    ) {
    }

    public record UpdateCourseConfigRequest(
            @Size(max = 255) String title,
            String description,
            @Size(max = 16) String language,
            Integer maxCapacity,
            String accessCode,
            GamificationConfig gamificationConfig,
            PrerequisiteRule prerequisiteRule
    ) {
    }

    public record CourseSummaryResponse(
            UUID id,
            UUID semesterId,
            String semesterTitle,
            String stableKey,
            int versionNumber,
            String code,
            String title,
            String description,
            String language,
            PublicationStatus publicationStatus,
            Integer maxCapacity,
            long activeEnrollments,
            long waitlistedCount,
            String accessCode,
            GamificationConfig gamificationConfig,
            PrerequisiteRule prerequisiteRule,
            PrerequisiteEvaluationResult prerequisiteStatus,
            EnrollmentStatus myEnrollmentStatus,
            int totalLessons,
            int completedLessons,
            double progressPercentage
    ) {
    }

    public record LessonDetailResponse(
            UUID id,
            String stableKey,
            String title,
            String contentMarkdown,
            LessonType lessonType,
            int estimatedMinutes,
            int videoDurationSeconds,
            List<String> keyTakeaways,
            int orderIndex,
            PrerequisiteRule prerequisiteRule,
            PrerequisiteEvaluationResult prerequisiteStatus,
            LessonProgressResponse progress
    ) {
    }

    public record ModuleDetailResponse(
            UUID id,
            String stableKey,
            String title,
            String description,
            int orderIndex,
            PrerequisiteRule prerequisiteRule,
            PrerequisiteEvaluationResult prerequisiteStatus,
            List<LessonDetailResponse> lessons
    ) {
    }

    public record CourseDetailResponse(
            CourseSummaryResponse course,
            List<ModuleDetailResponse> modules
    ) {
    }

    public record SkillTreeNodeResponse(
            UUID courseId,
            String stableKey,
            String code,
            String title,
            String language,
            UUID semesterId,
            String semesterTitle,
            int semesterOrder,
            PublicationStatus publicationStatus,
            GamificationConfig gamificationConfig,
            String state, // COMPLETED, UNLOCKED, LOCKED
            double progressPercentage,
            int completedLessons,
            int totalLessons,
            EnrollmentStatus enrollmentStatus,
            PrerequisiteEvaluationResult prerequisiteStatus
    ) {
    }

    public record SkillTreeEdgeResponse(
            String id,
            String sourceStableKey,
            String targetStableKey,
            boolean satisfied
    ) {
    }

    public record SkillTreeResponse(
            CurriculumSummaryResponse curriculum,
            List<SkillTreeNodeResponse> nodes,
            List<SkillTreeEdgeResponse> edges
    ) {
    }

    public record EnrollRequest(
            @NotNull UUID courseId
    ) {
    }

    public record RedeemAccessCodeRequest(
            @NotBlank String accessCode
    ) {
    }

    public record BulkCsvEnrollmentRequest(
            @NotNull UUID courseId,
            @NotNull UUID groupId,
            @NotBlank String csvContent
    ) {
    }

    public record EnrollmentResponse(
            UUID id,
            UUID learnerId,
            UUID courseId,
            String courseCode,
            String courseTitle,
            String courseLanguage,
            UUID groupId,
            EnrollmentSource source,
            EnrollmentStatus status,
            Instant enrolledAt
    ) {
    }

    public record BulkCsvEnrollmentResponse(
            UUID courseId,
            UUID groupId,
            int enrolledCount,
            int waitlistedCount,
            int alreadyEnrolledCount,
            int createdLearnersCount,
            List<String> errors
    ) {
    }

    public record UpdateLessonProgressRequest(
            @NotNull ProgressStatus status,
            @Min(0) int deltaActiveSeconds,
            @Min(0) int videoResumePositionSeconds,
            @Min(0) @Max(100) Double scorePercentage
    ) {
    }

    public record LessonProgressResponse(
            UUID lessonId,
            String lessonStableKey,
            ProgressStatus status,
            CompletionSource completionSource,
            int cumulativeActiveSeconds,
            int videoResumePositionSeconds,
            Double scorePercentage,
            Instant completedAt
    ) {
    }
}
