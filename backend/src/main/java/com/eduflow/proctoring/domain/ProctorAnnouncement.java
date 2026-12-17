package com.eduflow.proctoring.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "proctor_announcements")
public class ProctorAnnouncement extends TenantAwareEntity {

    @Column(name = "exam_id", nullable = false)
    private UUID examId;

    @Column(name = "proctor_id", nullable = false)
    private UUID proctorId;

    @Column(name = "message", nullable = false, columnDefinition = "TEXT")
    private String message;

    public UUID getExamId() { return examId; }
    public void setExamId(UUID examId) { this.examId = examId; }
    public UUID getProctorId() { return proctorId; }
    public void setProctorId(UUID proctorId) { this.proctorId = proctorId; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
