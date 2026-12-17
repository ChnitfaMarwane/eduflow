package com.eduflow.curriculum.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

@Entity
@Table(name = "course_modules")
public class CourseModule extends TenantAwareEntity {

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "stable_key", nullable = false, length = 100)
    private String stableKey;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "order_index", nullable = false)
    private int orderIndex = 1;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "prerequisite_rule", columnDefinition = "jsonb")
    private String prerequisiteRuleJson;

    public UUID getCourseId() {
        return courseId;
    }

    public void setCourseId(UUID courseId) {
        this.courseId = courseId;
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

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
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
