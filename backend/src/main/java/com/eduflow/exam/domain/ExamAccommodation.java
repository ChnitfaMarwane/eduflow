package com.eduflow.exam.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "exam_accommodations")
public class ExamAccommodation extends TenantAwareEntity {

    @Column(name = "exam_id", nullable = false)
    private UUID examId;

    @Column(name = "learner_id", nullable = false)
    private UUID learnerId;

    @Column(name = "extra_minutes", nullable = false)
    private int extraMinutes;

    @Column(name = "reason", length = 255)
    private String reason;

    public UUID getExamId() { return examId; }
    public void setExamId(UUID examId) { this.examId = examId; }
    public UUID getLearnerId() { return learnerId; }
    public void setLearnerId(UUID learnerId) { this.learnerId = learnerId; }
    public int getExtraMinutes() { return extraMinutes; }
    public void setExtraMinutes(int extraMinutes) { this.extraMinutes = extraMinutes; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}
