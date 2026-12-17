package com.eduflow.exam.repository;

import com.eduflow.exam.domain.Exam;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamRepository extends JpaRepository<Exam, UUID> {
    List<Exam> findAllByEstablishmentIdOrderByOpensAtDesc(UUID establishmentId);
    List<Exam> findAllByEstablishmentIdAndCourseIdOrderByOpensAtDesc(UUID establishmentId, UUID courseId);
    Optional<Exam> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
    boolean existsByEstablishmentId(UUID establishmentId);
}
