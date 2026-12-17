package com.eduflow.curriculum.repository;

import com.eduflow.curriculum.domain.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LessonRepository extends JpaRepository<Lesson, UUID> {
    List<Lesson> findAllByModuleIdOrderByOrderIndexAsc(UUID moduleId);
    List<Lesson> findAllByModuleIdInOrderByOrderIndexAsc(List<UUID> moduleIds);
    Optional<Lesson> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
}
