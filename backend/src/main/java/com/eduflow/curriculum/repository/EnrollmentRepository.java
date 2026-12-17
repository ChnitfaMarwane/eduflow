package com.eduflow.curriculum.repository;

import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EnrollmentRepository extends JpaRepository<Enrollment, UUID> {
    List<Enrollment> findAllByEstablishmentIdAndLearnerId(UUID establishmentId, UUID learnerId);
    List<Enrollment> findAllByEstablishmentIdAndCourseId(UUID establishmentId, UUID courseId);
    Optional<Enrollment> findByLearnerIdAndCourseId(UUID learnerId, UUID courseId);
    long countByCourseIdAndStatus(UUID courseId, EnrollmentStatus status);
    Optional<Enrollment> findFirstByCourseIdAndStatusOrderByEnrolledAtAsc(UUID courseId, EnrollmentStatus status);
}
