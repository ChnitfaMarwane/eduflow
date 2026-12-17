package com.eduflow.content.repository;

import com.eduflow.content.domain.MediaResource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MediaResourceRepository extends JpaRepository<MediaResource, UUID> {

    List<MediaResource> findAllByEstablishmentIdAndCourseIdOrderByCreatedAtDesc(
            UUID establishmentId,
            UUID courseId
    );

    List<MediaResource> findAllByEstablishmentIdAndCourseIdAndLessonIdOrderByCreatedAtDesc(
            UUID establishmentId,
            UUID courseId,
            UUID lessonId
    );

    Optional<MediaResource> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
}
