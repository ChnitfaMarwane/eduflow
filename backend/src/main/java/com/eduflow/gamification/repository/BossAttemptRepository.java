package com.eduflow.gamification.repository;

import com.eduflow.gamification.domain.BossAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BossAttemptRepository extends JpaRepository<BossAttempt, UUID> {
    List<BossAttempt> findAllByLearnerIdAndCourseId(UUID learnerId, UUID courseId);

    List<BossAttempt> findAllByLearnerIdAndBossId(UUID learnerId, UUID bossId);

    boolean existsByLearnerIdAndBossIdAndVictoryTrue(UUID learnerId, UUID bossId);
}
