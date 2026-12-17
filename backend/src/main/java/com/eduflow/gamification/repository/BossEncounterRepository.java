package com.eduflow.gamification.repository;

import com.eduflow.gamification.domain.BossEncounter;
import com.eduflow.gamification.domain.BossType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BossEncounterRepository extends JpaRepository<BossEncounter, UUID> {
    Optional<BossEncounter> findByIdAndEstablishmentId(UUID id, UUID establishmentId);

    List<BossEncounter> findAllByCourseIdAndEstablishmentId(UUID courseId, UUID establishmentId);

    Optional<BossEncounter> findByModuleId(UUID moduleId);

    Optional<BossEncounter> findByCourseIdAndBossType(UUID courseId, BossType bossType);

    boolean existsByCourseId(UUID courseId);
}
