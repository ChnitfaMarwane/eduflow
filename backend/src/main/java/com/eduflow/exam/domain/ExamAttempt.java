package com.eduflow.exam.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "exam_attempts")
public class ExamAttempt extends TenantAwareEntity {

    @Column(name = "exam_id", nullable = false)
    private UUID examId;

    @Column(name = "learner_id", nullable = false)
    private UUID learnerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 24)
    private AttemptStatus status = AttemptStatus.IN_PROGRESS;

    @Column(name = "server_started_at", nullable = false)
    private Instant serverStartedAt;

    @Column(name = "base_duration_seconds", nullable = false)
    private int baseDurationSeconds;

    @Column(name = "accommodation_extra_seconds", nullable = false)
    private int accommodationExtraSeconds = 0;

    @Column(name = "proctor_granted_extra_seconds", nullable = false)
    private int proctorGrantedExtraSeconds = 0;

    @Column(name = "effective_deadline_at", nullable = false)
    private Instant effectiveDeadlineAt;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "question_order_json", nullable = false, columnDefinition = "jsonb")
    private String questionOrderJson = "[]";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "option_order_json", nullable = false, columnDefinition = "jsonb")
    private String optionOrderJson = "{}";

    @Column(name = "auto_score")
    private Double autoScore;

    @Column(name = "manual_score")
    private Double manualScore;

    @Column(name = "final_score")
    private Double finalScore;

    @Column(name = "max_possible_points", nullable = false)
    private double maxPossiblePoints = 20.0;

    @Enumerated(EnumType.STRING)
    @Column(name = "grading_status", nullable = false, length = 32)
    private GradingStatus gradingStatus = GradingStatus.PENDING;

    @Column(name = "last_activity_at", nullable = false)
    private Instant lastActivityAt = Instant.now();

    public UUID getExamId() { return examId; }
    public void setExamId(UUID examId) { this.examId = examId; }
    public UUID getLearnerId() { return learnerId; }
    public void setLearnerId(UUID learnerId) { this.learnerId = learnerId; }
    public AttemptStatus getStatus() { return status; }
    public void setStatus(AttemptStatus status) { this.status = status; }
    public Instant getServerStartedAt() { return serverStartedAt; }
    public void setServerStartedAt(Instant serverStartedAt) { this.serverStartedAt = serverStartedAt; }
    public int getBaseDurationSeconds() { return baseDurationSeconds; }
    public void setBaseDurationSeconds(int baseDurationSeconds) { this.baseDurationSeconds = baseDurationSeconds; }
    public int getAccommodationExtraSeconds() { return accommodationExtraSeconds; }
    public void setAccommodationExtraSeconds(int accommodationExtraSeconds) { this.accommodationExtraSeconds = accommodationExtraSeconds; }
    public int getProctorGrantedExtraSeconds() { return proctorGrantedExtraSeconds; }
    public void setProctorGrantedExtraSeconds(int proctorGrantedExtraSeconds) { this.proctorGrantedExtraSeconds = proctorGrantedExtraSeconds; }
    public Instant getEffectiveDeadlineAt() { return effectiveDeadlineAt; }
    public void setEffectiveDeadlineAt(Instant effectiveDeadlineAt) { this.effectiveDeadlineAt = effectiveDeadlineAt; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
    public String getQuestionOrderJson() { return questionOrderJson; }
    public void setQuestionOrderJson(String questionOrderJson) { this.questionOrderJson = questionOrderJson; }
    public String getOptionOrderJson() { return optionOrderJson; }
    public void setOptionOrderJson(String optionOrderJson) { this.optionOrderJson = optionOrderJson; }
    public Double getAutoScore() { return autoScore; }
    public void setAutoScore(Double autoScore) { this.autoScore = autoScore; }
    public Double getManualScore() { return manualScore; }
    public void setManualScore(Double manualScore) { this.manualScore = manualScore; }
    public Double getFinalScore() { return finalScore; }
    public void setFinalScore(Double finalScore) { this.finalScore = finalScore; }
    public double getMaxPossiblePoints() { return maxPossiblePoints; }
    public void setMaxPossiblePoints(double maxPossiblePoints) { this.maxPossiblePoints = maxPossiblePoints; }
    public GradingStatus getGradingStatus() { return gradingStatus; }
    public void setGradingStatus(GradingStatus gradingStatus) { this.gradingStatus = gradingStatus; }
    public Instant getLastActivityAt() { return lastActivityAt; }
    public void setLastActivityAt(Instant lastActivityAt) { this.lastActivityAt = lastActivityAt; }
}
