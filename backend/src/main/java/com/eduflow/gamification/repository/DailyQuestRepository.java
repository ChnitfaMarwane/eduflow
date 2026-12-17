package com.eduflow.gamification.repository;

import com.eduflow.gamification.domain.DailyQuest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DailyQuestRepository extends JpaRepository<DailyQuest, UUID> {
    List<DailyQuest> findAllByLearnerIdAndQuestDateOrderByCreatedAtAsc(UUID learnerId, LocalDate questDate);

    Optional<DailyQuest> findByIdAndLearnerId(UUID id, UUID learnerId);

    boolean existsByLearnerIdAndQuestDate(UUID learnerId, LocalDate questDate);
}
