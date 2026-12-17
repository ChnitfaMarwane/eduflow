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
@Table(name = "exams")
public class Exam extends TenantAwareEntity {

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "exam_mode", nullable = false, length = 24)
    private ExamMode examMode = ExamMode.OFFICIAL_PROCTORED;

    @Column(name = "opens_at", nullable = false)
    private Instant opensAt;

    @Column(name = "closes_at", nullable = false)
    private Instant closesAt;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    @Column(name = "max_score", nullable = false)
    private double maxScore = 20.0;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "selection_policy_json", nullable = false, columnDefinition = "jsonb")
    private String selectionPolicyJson = "{\"easyCount\":2,\"mediumCount\":2,\"hardCount\":1}";

    @Column(name = "shuffle_questions", nullable = false)
    private boolean shuffleQuestions = true;

    @Column(name = "shuffle_options", nullable = false)
    private boolean shuffleOptions = true;

    @Column(name = "encrypted_subject_payload", columnDefinition = "TEXT")
    private String encryptedSubjectPayload;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "prerequisite_rule", columnDefinition = "jsonb")
    private String prerequisiteRuleJson;

    @Column(name = "published", nullable = false)
    private boolean published = true;

    @Column(name = "double_blind_enabled", nullable = false)
    private boolean doubleBlindEnabled = false;

    @Column(name = "jury_validated", nullable = false)
    private boolean juryValidated = false;

    @Column(name = "jury_validated_by")
    private UUID juryValidatedBy;

    @Column(name = "jury_validated_at")
    private Instant juryValidatedAt;

    @Column(name = "grades_published", nullable = false)
    private boolean gradesPublished = false;

    @Column(name = "created_by")
    private UUID createdBy;

    public UUID getCourseId() { return courseId; }
    public void setCourseId(UUID courseId) { this.courseId = courseId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public ExamMode getExamMode() { return examMode; }
    public void setExamMode(ExamMode examMode) { this.examMode = examMode; }
    public Instant getOpensAt() { return opensAt; }
    public void setOpensAt(Instant opensAt) { this.opensAt = opensAt; }
    public Instant getClosesAt() { return closesAt; }
    public void setClosesAt(Instant closesAt) { this.closesAt = closesAt; }
    public int getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }
    public double getMaxScore() { return maxScore; }
    public void setMaxScore(double maxScore) { this.maxScore = maxScore; }
    public String getSelectionPolicyJson() { return selectionPolicyJson; }
    public void setSelectionPolicyJson(String selectionPolicyJson) { this.selectionPolicyJson = selectionPolicyJson; }
    public boolean isShuffleQuestions() { return shuffleQuestions; }
    public void setShuffleQuestions(boolean shuffleQuestions) { this.shuffleQuestions = shuffleQuestions; }
    public boolean isShuffleOptions() { return shuffleOptions; }
    public void setShuffleOptions(boolean shuffleOptions) { this.shuffleOptions = shuffleOptions; }
    public String getEncryptedSubjectPayload() { return encryptedSubjectPayload; }
    public void setEncryptedSubjectPayload(String encryptedSubjectPayload) { this.encryptedSubjectPayload = encryptedSubjectPayload; }
    public String getPrerequisiteRuleJson() { return prerequisiteRuleJson; }
    public void setPrerequisiteRuleJson(String prerequisiteRuleJson) { this.prerequisiteRuleJson = prerequisiteRuleJson; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }
    public boolean isDoubleBlindEnabled() { return doubleBlindEnabled; }
    public void setDoubleBlindEnabled(boolean doubleBlindEnabled) { this.doubleBlindEnabled = doubleBlindEnabled; }
    public boolean isJuryValidated() { return juryValidated; }
    public void setJuryValidated(boolean juryValidated) { this.juryValidated = juryValidated; }
    public UUID getJuryValidatedBy() { return juryValidatedBy; }
    public void setJuryValidatedBy(UUID juryValidatedBy) { this.juryValidatedBy = juryValidatedBy; }
    public Instant getJuryValidatedAt() { return juryValidatedAt; }
    public void setJuryValidatedAt(Instant juryValidatedAt) { this.juryValidatedAt = juryValidatedAt; }
    public boolean isGradesPublished() { return gradesPublished; }
    public void setGradesPublished(boolean gradesPublished) { this.gradesPublished = gradesPublished; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
}
