package com.eduflow.grading.repository;

import com.eduflow.grading.domain.GradeRectification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface GradeRectificationRepository extends JpaRepository<GradeRectification, UUID> {
    List<GradeRectification> findAllByEstablishmentIdAndExamIdOrderByCreatedAtDesc(UUID establishmentId, UUID examId);
    List<GradeRectification> findAllByAttemptIdOrderByCreatedAtDesc(UUID attemptId);
}
