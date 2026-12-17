package com.eduflow.gamification.repository;

import com.eduflow.gamification.domain.ActiveLearningDaily;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public interface ActiveLearningDailyRepository extends JpaRepository<ActiveLearningDaily, UUID> {
    Optional<ActiveLearningDaily> findByLearnerIdAndActivityDate(UUID learnerId, LocalDate activityDate);
}
