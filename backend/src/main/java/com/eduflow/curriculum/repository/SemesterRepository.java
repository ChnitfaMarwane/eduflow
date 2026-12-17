package com.eduflow.curriculum.repository;

import com.eduflow.curriculum.domain.Semester;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SemesterRepository extends JpaRepository<Semester, UUID> {
    List<Semester> findAllByCurriculumIdOrderByOrderIndexAsc(UUID curriculumId);
    Optional<Semester> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
}
