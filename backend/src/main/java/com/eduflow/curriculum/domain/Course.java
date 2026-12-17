package com.eduflow.curriculum.domain;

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
@Table(name = "courses")
public class Course extends TenantAwareEntity {

    @Column(name = "semester_id")
    private UUID semesterId;

    @Column(name = "stable_key", nullable = false, length = 100)
    private String stableKey;

    @Column(name = "version_number", nullable = false)
    private int versionNumber = 1;

    @Column(name = "code", nullable = false, length = 64)
    private String code;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    /**
     * Instructor-selected course content language (independent of platform UI language).
     */
    @Column(name = "language", nullable = false, length = 16)
    private String language = "en";

    @Enumerated(EnumType.STRING)
    @Column(name = "publication_status", nullable = false, length = 24)
    private PublicationStatus publicationStatus = PublicationStatus.DRAFT;

    @Column(name = "max_capacity")
    private Integer maxCapacity;

    @Column(name = "access_code", length = 64)
    private String accessCode;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "gamification_config", nullable = false, columnDefinition = "jsonb")
    private String gamificationConfigJson =
            "{\"enabled\":true,\"xpEnabled\":true,\"leaguesEnabled\":true,\"dailyQuestsEnabled\":true,\"badgesEnabled\":true,\"ambushQuestionsEnabled\":true}";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "prerequisite_rule", columnDefinition = "jsonb")
    private String prerequisiteRuleJson;

    @Column(name = "instructor_id")
    private UUID instructorId;

    @Column(name = "published_at")
    private Instant publishedAt;

    public UUID getSemesterId() {
        return semesterId;
    }

    public void setSemesterId(UUID semesterId) {
        this.semesterId = semesterId;
    }

    public String getStableKey() {
        return stableKey;
    }

    public void setStableKey(String stableKey) {
        this.stableKey = stableKey;
    }

    public int getVersionNumber() {
        return versionNumber;
    }

    public void setVersionNumber(int versionNumber) {
        this.versionNumber = versionNumber;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public PublicationStatus getPublicationStatus() {
        return publicationStatus;
    }

    public void setPublicationStatus(PublicationStatus publicationStatus) {
        this.publicationStatus = publicationStatus;
    }

    public Integer getMaxCapacity() {
        return maxCapacity;
    }

    public void setMaxCapacity(Integer maxCapacity) {
        this.maxCapacity = maxCapacity;
    }

    public String getAccessCode() {
        return accessCode;
    }

    public void setAccessCode(String accessCode) {
        this.accessCode = accessCode;
    }

    public String getGamificationConfigJson() {
        return gamificationConfigJson;
    }

    public void setGamificationConfigJson(String gamificationConfigJson) {
        this.gamificationConfigJson = gamificationConfigJson;
    }

    public String getPrerequisiteRuleJson() {
        return prerequisiteRuleJson;
    }

    public void setPrerequisiteRuleJson(String prerequisiteRuleJson) {
        this.prerequisiteRuleJson = prerequisiteRuleJson;
    }

    public UUID getInstructorId() {
        return instructorId;
    }

    public void setInstructorId(UUID instructorId) {
        this.instructorId = instructorId;
    }

    public Instant getPublishedAt() {
        return publishedAt;
    }

    public void setPublishedAt(Instant publishedAt) {
        this.publishedAt = publishedAt;
    }
}
