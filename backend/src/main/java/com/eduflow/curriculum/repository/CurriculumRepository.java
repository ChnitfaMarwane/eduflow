package com.eduflow.curriculum.repository;

import com.eduflow.curriculum.domain.Curriculum;
import com.eduflow.curriculum.domain.PublicationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CurriculumRepository extends JpaRepository<Curriculum, UUID> {
    List<Curriculum> findAllByEstablishmentIdOrderByStableKeyAscVersionNumberDesc(UUID establishmentId);
    List<Curriculum> findAllByEstablishmentIdAndPublicationStatusOrderByStableKeyAscVersionNumberDesc(
            UUID establishmentId,
            PublicationStatus publicationStatus
    );
    Optional<Curriculum> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
    Optional<Curriculum> findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(UUID establishmentId, String stableKey);
}
