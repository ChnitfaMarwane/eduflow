package com.eduflow.curriculum.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

@Entity
@Table(name = "lessons")
public class Lesson extends TenantAwareEntity {

    @Column(name = "module_id", nullable = false)
    private UUID moduleId;

    @Column(name = "stable_key", nullable = false, length = 100)
    private String stableKey;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "content_markdown", nullable = false, columnDefinition = "TEXT")
    private String contentMarkdown = "";

    @Enumerated(EnumType.STRING)
    @Column(name = "lesson_type", nullable = false, length = 24)
    private LessonType lessonType = LessonType.ARTICLE;

    @Column(name = "estimated_minutes", nullable = false)
    private int estimatedMinutes = 15;

    @Column(name = "video_duration_seconds", nullable = false)
    private int videoDurationSeconds = 0;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "key_takeaways", nullable = false, columnDefinition = "jsonb")
    private String keyTakeawaysJson = "[]";

    @Column(name = "order_index", nullable = false)
    private int orderIndex = 1;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "prerequisite_rule", columnDefinition = "jsonb")
    private String prerequisiteRuleJson;

    public UUID getModuleId() {
        return moduleId;
    }

    public void setModuleId(UUID moduleId) {
        this.moduleId = moduleId;
    }

    public String getStableKey() {
        return stableKey;
    }

    public void setStableKey(String stableKey) {
        this.stableKey = stableKey;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getContentMarkdown() {
        return contentMarkdown;
    }

    public void setContentMarkdown(String contentMarkdown) {
        this.contentMarkdown = contentMarkdown;
    }

    public LessonType getLessonType() {
        return lessonType;
    }

    public void setLessonType(LessonType lessonType) {
        this.lessonType = lessonType;
    }

    public int getEstimatedMinutes() {
        return estimatedMinutes;
    }

    public void setEstimatedMinutes(int estimatedMinutes) {
        this.estimatedMinutes = estimatedMinutes;
    }

    public int getVideoDurationSeconds() {
        return videoDurationSeconds;
    }

    public void setVideoDurationSeconds(int videoDurationSeconds) {
        this.videoDurationSeconds = videoDurationSeconds;
    }

    public String getKeyTakeawaysJson() {
        return keyTakeawaysJson;
    }

    public void setKeyTakeawaysJson(String keyTakeawaysJson) {
        this.keyTakeawaysJson = keyTakeawaysJson;
    }

    public int getOrderIndex() {
        return orderIndex;
    }

    public void setOrderIndex(int orderIndex) {
        this.orderIndex = orderIndex;
    }

    public String getPrerequisiteRuleJson() {
        return prerequisiteRuleJson;
    }

    public void setPrerequisiteRuleJson(String prerequisiteRuleJson) {
        this.prerequisiteRuleJson = prerequisiteRuleJson;
    }
}
