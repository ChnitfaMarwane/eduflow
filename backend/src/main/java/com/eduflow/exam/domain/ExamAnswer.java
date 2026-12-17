package com.eduflow.exam.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "exam_answers")
public class ExamAnswer extends TenantAwareEntity {

    @Column(name = "attempt_id", nullable = false)
    private UUID attemptId;

    @Column(name = "question_id", nullable = false)
    private UUID questionId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "answer_payload_json", nullable = false, columnDefinition = "jsonb")
    private String answerPayloadJson = "{}";

    @Column(name = "client_saved_at")
    private Instant clientSavedAt;

    @Column(name = "server_received_at", nullable = false)
    private Instant serverReceivedAt = Instant.now();

    @Column(name = "response_time_ms", nullable = false)
    private long responseTimeMs = 0L;

    @Column(name = "client_sequence", nullable = false)
    private long clientSequence = 0L;

    @Column(name = "auto_points_awarded")
    private Double autoPointsAwarded;

    @Column(name = "manual_points_awarded")
    private Double manualPointsAwarded;

    @Column(name = "grader_comment", columnDefinition = "TEXT")
    private String graderComment;

    public UUID getAttemptId() { return attemptId; }
    public void setAttemptId(UUID attemptId) { this.attemptId = attemptId; }
    public UUID getQuestionId() { return questionId; }
    public void setQuestionId(UUID questionId) { this.questionId = questionId; }
    public String getAnswerPayloadJson() { return answerPayloadJson; }
    public void setAnswerPayloadJson(String answerPayloadJson) { this.answerPayloadJson = answerPayloadJson; }
    public Instant getClientSavedAt() { return clientSavedAt; }
    public void setClientSavedAt(Instant clientSavedAt) { this.clientSavedAt = clientSavedAt; }
    public Instant getServerReceivedAt() { return serverReceivedAt; }
    public void setServerReceivedAt(Instant serverReceivedAt) { this.serverReceivedAt = serverReceivedAt; }
    public long getResponseTimeMs() { return responseTimeMs; }
    public void setResponseTimeMs(long responseTimeMs) { this.responseTimeMs = responseTimeMs; }
    public long getClientSequence() { return clientSequence; }
    public void setClientSequence(long clientSequence) { this.clientSequence = clientSequence; }
    public Double getAutoPointsAwarded() { return autoPointsAwarded; }
    public void setAutoPointsAwarded(Double autoPointsAwarded) { this.autoPointsAwarded = autoPointsAwarded; }
    public Double getManualPointsAwarded() { return manualPointsAwarded; }
    public void setManualPointsAwarded(Double manualPointsAwarded) { this.manualPointsAwarded = manualPointsAwarded; }
    public String getGraderComment() { return graderComment; }
    public void setGraderComment(String graderComment) { this.graderComment = graderComment; }
}
