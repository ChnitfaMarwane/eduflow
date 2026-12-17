package com.eduflow.exam.domain;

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
@Table(name = "question_bank")
public class QuestionBankItem extends TenantAwareEntity {

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "topic", nullable = false, length = 128)
    private String topic;

    @Enumerated(EnumType.STRING)
    @Column(name = "difficulty", nullable = false, length = 16)
    private Difficulty difficulty;

    @Enumerated(EnumType.STRING)
    @Column(name = "question_type", nullable = false, length = 24)
    private QuestionType questionType;

    @Column(name = "prompt", nullable = false, columnDefinition = "TEXT")
    private String prompt;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "options_json", nullable = false, columnDefinition = "jsonb")
    private String optionsJson = "[]";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "answer_key_json", nullable = false, columnDefinition = "jsonb")
    private String answerKeyJson = "{}";

    @Column(name = "rubric_text", columnDefinition = "TEXT")
    private String rubricText;

    @Column(name = "points", nullable = false)
    private double points = 1.0;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "stats_json", nullable = false, columnDefinition = "jsonb")
    private String statsJson = "{}";

    @Column(name = "created_by")
    private UUID createdBy;

    public UUID getCourseId() { return courseId; }
    public void setCourseId(UUID courseId) { this.courseId = courseId; }
    public String getTopic() { return topic; }
    public void setTopic(String topic) { this.topic = topic; }
    public Difficulty getDifficulty() { return difficulty; }
    public void setDifficulty(Difficulty difficulty) { this.difficulty = difficulty; }
    public QuestionType getQuestionType() { return questionType; }
    public void setQuestionType(QuestionType questionType) { this.questionType = questionType; }
    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }
    public String getOptionsJson() { return optionsJson; }
    public void setOptionsJson(String optionsJson) { this.optionsJson = optionsJson; }
    public String getAnswerKeyJson() { return answerKeyJson; }
    public void setAnswerKeyJson(String answerKeyJson) { this.answerKeyJson = answerKeyJson; }
    public String getRubricText() { return rubricText; }
    public void setRubricText(String rubricText) { this.rubricText = rubricText; }
    public double getPoints() { return points; }
    public void setPoints(double points) { this.points = points; }
    public String getStatsJson() { return statsJson; }
    public void setStatsJson(String statsJson) { this.statsJson = statsJson; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
}
