package com.eduflow.curriculum.repository;

import com.eduflow.curriculum.domain.CourseModule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CourseModuleRepository extends JpaRepository<CourseModule, UUID> {
    List<CourseModule> findAllByCourseIdOrderByOrderIndexAsc(UUID courseId);
    List<CourseModule> findAllByCourseIdInOrderByOrderIndexAsc(List<UUID> courseIds);
    Optional<CourseModule> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
}
