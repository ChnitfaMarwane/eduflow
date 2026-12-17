package com.eduflow.gamification.repository;

import com.eduflow.gamification.domain.CourseXp;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CourseXpRepository extends JpaRepository<CourseXp, UUID> {

    Optional<CourseXp> findByCourseIdAndUserId(UUID courseId, UUID userId);

    List<CourseXp> findAllByEstablishmentIdAndCourseIdOrderByXpDesc(UUID establishmentId, UUID courseId);
}
