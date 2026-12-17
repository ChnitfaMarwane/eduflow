package com.eduflow.grading.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "course_grade_formulas")
public class CourseGradeFormula extends TenantAwareEntity {

    @Column(name = "course_id", nullable = false, unique = true)
    private UUID courseId;

    @Column(name = "exam_weight", nullable = false)
    private double examWeight = 0.60;

    @Column(name = "assignment_weight", nullable = false)
    private double assignmentWeight = 0.30;

    @Column(name = "participation_weight", nullable = false)
    private double participationWeight = 0.10;

    public UUID getCourseId() { return courseId; }
    public void setCourseId(UUID courseId) { this.courseId = courseId; }
    public double getExamWeight() { return examWeight; }
    public void setExamWeight(double examWeight) { this.examWeight = examWeight; }
    public double getAssignmentWeight() { return assignmentWeight; }
    public void setAssignmentWeight(double assignmentWeight) { this.assignmentWeight = assignmentWeight; }
    public double getParticipationWeight() { return participationWeight; }
    public void setParticipationWeight(double participationWeight) { this.participationWeight = participationWeight; }
}
