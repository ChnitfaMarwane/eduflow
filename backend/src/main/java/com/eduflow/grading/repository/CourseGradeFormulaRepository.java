package com.eduflow.grading.repository;

import com.eduflow.grading.domain.CourseGradeFormula;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CourseGradeFormulaRepository extends JpaRepository<CourseGradeFormula, UUID> {
    Optional<CourseGradeFormula> findByCourseIdAndEstablishmentId(UUID courseId, UUID establishmentId);
}
