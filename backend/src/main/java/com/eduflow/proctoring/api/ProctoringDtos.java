package com.eduflow.proctoring.api;

import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.proctoring.domain.IncidentSeverity;
import com.eduflow.proctoring.domain.IncidentType;
import com.eduflow.proctoring.domain.RiskLevel;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ProctoringDtos {

    private ProctoringDtos() {
    }

    public record ReportIncidentRequest(
            @NotNull IncidentType incidentType,
            String details,
            Instant clientTimestamp
    ) {
    }

    public record IncidentResponse(
            UUID id,
            UUID attemptId,
            UUID learnerId,
            String learnerName,
            IncidentType incidentType,
            IncidentSeverity severity,
            String details,
            Instant clientTimestamp,
            Instant serverTimestamp
    ) {
    }

    public record AnnouncementRequest(
            @NotBlank String message
    ) {
    }

    public record AnnouncementResponse(
            UUID id,
            UUID examId,
            UUID proctorId,
            String message,
            Instant createdAt
    ) {
    }

    public record GrantExtraTimeRequest(
            UUID attemptId, // null => apply to ALL active candidates in the exam session
            @Min(1) int extraMinutes,
            String reason
    ) {
    }

    public record GrantExtraTimeResponse(
            UUID examId,
            int affectedCandidates,
            int extraMinutes,
            Instant serverNowUtc
    ) {
    }

    public record CandidateRadarRow(
            UUID attemptId,
            UUID learnerId,
            String learnerName,
            String learnerEmail,
            AttemptStatus status,
            long remainingSeconds,
            int answeredCount,
            int totalQuestions,
            int proctorExtraMinutes,
            int incidentCount,
            int highSeverityIncidents,
            int abnormalTimingCount,
            double maxSimilarityScore,
            String mostSimilarLearnerName,
            int riskScore,
            RiskLevel riskLevel,
            Instant lastActivityAt
    ) {
    }

    public record ProctorRoomSnapshotResponse(
            UUID examId,
            String examTitle,
            Instant serverNowUtc,
            int totalCandidates,
            int activeCandidates,
            int redAlertsCount,
            int amberAlertsCount,
            List<CandidateRadarRow> candidates,
            List<IncidentResponse> recentIncidents,
            List<AnnouncementResponse> announcements
    ) {
    }
}
