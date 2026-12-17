package com.eduflow.grading.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "grading_reviews")
public class GradingReview extends TenantAwareEntity {

    @Column(name = "attempt_id", nullable = false)
    private UUID attemptId;

    @Column(name = "grader_id", nullable = false)
    private UUID graderId;

    @Enumerated(EnumType.STRING)
    @Column(name = "grader_role_slot", nullable = false, length = 24)
    private GraderRoleSlot graderRoleSlot;

    @Column(name = "awarded_score", nullable = false)
    private double awardedScore;

    @Column(name = "rubric_notes", columnDefinition = "TEXT")
    private String rubricNotes;

    public UUID getAttemptId() { return attemptId; }
    public void setAttemptId(UUID attemptId) { this.attemptId = attemptId; }
    public UUID getGraderId() { return graderId; }
    public void setGraderId(UUID graderId) { this.graderId = graderId; }
    public GraderRoleSlot getGraderRoleSlot() { return graderRoleSlot; }
    public void setGraderRoleSlot(GraderRoleSlot graderRoleSlot) { this.graderRoleSlot = graderRoleSlot; }
    public double getAwardedScore() { return awardedScore; }
    public void setAwardedScore(double awardedScore) { this.awardedScore = awardedScore; }
    public String getRubricNotes() { return rubricNotes; }
    public void setRubricNotes(String rubricNotes) { this.rubricNotes = rubricNotes; }
}
