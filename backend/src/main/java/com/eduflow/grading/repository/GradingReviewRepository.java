package com.eduflow.grading.repository;

import com.eduflow.grading.domain.GraderRoleSlot;
import com.eduflow.grading.domain.GradingReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GradingReviewRepository extends JpaRepository<GradingReview, UUID> {
    List<GradingReview> findAllByAttemptIdOrderByCreatedAtAsc(UUID attemptId);
    List<GradingReview> findAllByAttemptIdIn(List<UUID> attemptIds);
    Optional<GradingReview> findByAttemptIdAndGraderRoleSlot(UUID attemptId, GraderRoleSlot slot);
}
