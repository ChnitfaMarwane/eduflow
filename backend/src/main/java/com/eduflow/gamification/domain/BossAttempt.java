package com.eduflow.gamification.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "boss_attempts")
public class BossAttempt extends TenantAwareEntity {

    @Column(name = "learner_id", nullable = false)
    private UUID learnerId;

    @Column(name = "boss_id", nullable = false)
    private UUID bossId;

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "module_id")
    private UUID moduleId;

    @Column(name = "score_percentage", nullable = false)
    private double scorePercentage;

    @Column(name = "correct_count", nullable = false)
    private int correctCount;

    @Column(name = "total_questions", nullable = false)
    private int totalQuestions;

    @Column(name = "victory", nullable = false)
    private boolean victory;

    @Column(name = "fast_track_skip", nullable = false)
    private boolean fastTrackSkip;

    @Column(name = "skipped_lessons_count", nullable = false)
    private int skippedLessonsCount;

    @Column(name = "ambush_triggered", nullable = false)
    private boolean ambushTriggered;

    @Column(name = "ambush_correct", nullable = false)
    private boolean ambushCorrect;

    @Column(name = "xp_awarded", nullable = false)
    private int xpAwarded;

    @Column(name = "coins_awarded", nullable = false)
    private int coinsAwarded;

    @Column(name = "completed_at", nullable = false)
    private Instant completedAt = Instant.now();

    public UUID getLearnerId() {
        return learnerId;
    }

    public void setLearnerId(UUID learnerId) {
        this.learnerId = learnerId;
    }

    public UUID getBossId() {
        return bossId;
    }

    public void setBossId(UUID bossId) {
        this.bossId = bossId;
    }

    public UUID getCourseId() {
        return courseId;
    }

    public void setCourseId(UUID courseId) {
        this.courseId = courseId;
    }

    public UUID getModuleId() {
        return moduleId;
    }

    public void setModuleId(UUID moduleId) {
        this.moduleId = moduleId;
    }

    public double getScorePercentage() {
        return scorePercentage;
    }

    public void setScorePercentage(double scorePercentage) {
        this.scorePercentage = scorePercentage;
    }

    public int getCorrectCount() {
        return correctCount;
    }

    public void setCorrectCount(int correctCount) {
        this.correctCount = correctCount;
    }

    public int getTotalQuestions() {
        return totalQuestions;
    }

    public void setTotalQuestions(int totalQuestions) {
        this.totalQuestions = totalQuestions;
    }

    public boolean isVictory() {
        return victory;
    }

    public void setVictory(boolean victory) {
        this.victory = victory;
    }

    public boolean isFastTrackSkip() {
        return fastTrackSkip;
    }

    public void setFastTrackSkip(boolean fastTrackSkip) {
        this.fastTrackSkip = fastTrackSkip;
    }

    public int getSkippedLessonsCount() {
        return skippedLessonsCount;
    }

    public void setSkippedLessonsCount(int skippedLessonsCount) {
        this.skippedLessonsCount = skippedLessonsCount;
    }

    public boolean isAmbushTriggered() {
        return ambushTriggered;
    }

    public void setAmbushTriggered(boolean ambushTriggered) {
        this.ambushTriggered = ambushTriggered;
    }

    public boolean isAmbushCorrect() {
        return ambushCorrect;
    }

    public void setAmbushCorrect(boolean ambushCorrect) {
        this.ambushCorrect = ambushCorrect;
    }

    public int getXpAwarded() {
        return xpAwarded;
    }

    public void setXpAwarded(int xpAwarded) {
        this.xpAwarded = xpAwarded;
    }

    public int getCoinsAwarded() {
        return coinsAwarded;
    }

    public void setCoinsAwarded(int coinsAwarded) {
        this.coinsAwarded = coinsAwarded;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(Instant completedAt) {
        this.completedAt = completedAt;
    }
}
