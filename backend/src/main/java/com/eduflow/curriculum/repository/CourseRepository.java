package com.eduflow.curriculum.repository;

import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.PublicationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CourseRepository extends JpaRepository<Course, UUID> {
    List<Course> findAllByEstablishmentIdOrderByCodeAscVersionNumberDesc(UUID establishmentId);
    List<Course> findAllByEstablishmentIdAndPublicationStatusOrderByCodeAsc(UUID establishmentId, PublicationStatus status);
    List<Course> findAllBySemesterIdInOrderByCodeAsc(List<UUID> semesterIds);
    List<Course> findAllBySemesterIdOrderByCodeAsc(UUID semesterId);
    Optional<Course> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
    Optional<Course> findByEstablishmentIdAndAccessCodeIgnoreCase(UUID establishmentId, String accessCode);
    Optional<Course> findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(UUID establishmentId, String stableKey);
    List<Course> findAllByEstablishmentIdAndStableKey(UUID establishmentId, String stableKey);
}
