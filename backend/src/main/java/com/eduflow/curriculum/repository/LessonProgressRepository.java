package com.eduflow.curriculum.repository;

import com.eduflow.curriculum.domain.LessonProgress;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LessonProgressRepository extends JpaRepository<LessonProgress, UUID> {
    List<LessonProgress> findAllByEstablishmentIdAndLearnerId(UUID establishmentId, UUID learnerId);
    List<LessonProgress> findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(
            UUID establishmentId,
            UUID learnerId,
            String courseStableKey
    );
    Optional<LessonProgress> findByLearnerIdAndLessonId(UUID learnerId, UUID lessonId);
}
