package com.eduflow.curriculum.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "lesson_progress")
public class LessonProgress extends TenantAwareEntity {

    @Column(name = "learner_id", nullable = false)
    private UUID learnerId;

    @Column(name = "lesson_id", nullable = false)
    private UUID lessonId;

    @Column(name = "lesson_stable_key", nullable = false, length = 100)
    private String lessonStableKey;

    @Column(name = "course_stable_key", nullable = false, length = 100)
    private String courseStableKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 24)
    private ProgressStatus status = ProgressStatus.NOT_STARTED;

    @Enumerated(EnumType.STRING)
    @Column(name = "completion_source", nullable = false, length = 32)
    private CompletionSource completionSource = CompletionSource.STANDARD;

    @Column(name = "cumulative_active_seconds", nullable = false)
    private int cumulativeActiveSeconds = 0;

    @Column(name = "video_resume_position_seconds", nullable = false)
    private int videoResumePositionSeconds = 0;

    @Column(name = "score_percentage")
    private Double scorePercentage;

    @Column(name = "completed_at")
    private Instant completedAt;

    public UUID getLearnerId() {
        return learnerId;
    }

    public void setLearnerId(UUID learnerId) {
        this.learnerId = learnerId;
    }

    public UUID getLessonId() {
        return lessonId;
    }

    public void setLessonId(UUID lessonId) {
        this.lessonId = lessonId;
    }

    public String getLessonStableKey() {
        return lessonStableKey;
    }

    public void setLessonStableKey(String lessonStableKey) {
        this.lessonStableKey = lessonStableKey;
    }

    public String getCourseStableKey() {
        return courseStableKey;
    }

    public void setCourseStableKey(String courseStableKey) {
        this.courseStableKey = courseStableKey;
    }

    public ProgressStatus getStatus() {
        return status;
    }

    public void setStatus(ProgressStatus status) {
        this.status = status;
    }

    public CompletionSource getCompletionSource() {
        return completionSource;
    }

    public void setCompletionSource(CompletionSource completionSource) {
        this.completionSource = completionSource;
    }

    public int getCumulativeActiveSeconds() {
        return cumulativeActiveSeconds;
    }

    public void setCumulativeActiveSeconds(int cumulativeActiveSeconds) {
        this.cumulativeActiveSeconds = cumulativeActiveSeconds;
    }

    public int getVideoResumePositionSeconds() {
        return videoResumePositionSeconds;
    }

    public void setVideoResumePositionSeconds(int videoResumePositionSeconds) {
        this.videoResumePositionSeconds = videoResumePositionSeconds;
    }

    public Double getScorePercentage() {
        return scorePercentage;
    }

    public void setScorePercentage(Double scorePercentage) {
        this.scorePercentage = scorePercentage;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }
}
