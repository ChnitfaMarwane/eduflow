package com.eduflow.exam.repository;

import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.exam.domain.ExamAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamAttemptRepository extends JpaRepository<ExamAttempt, UUID> {
    Optional<ExamAttempt> findByExamIdAndLearnerId(UUID examId, UUID learnerId);
    Optional<ExamAttempt> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
    List<ExamAttempt> findAllByExamIdOrderByServerStartedAtAsc(UUID examId);
    List<ExamAttempt> findAllByExamIdAndStatus(UUID examId, AttemptStatus status);
    List<ExamAttempt> findAllByStatus(AttemptStatus status);
    List<ExamAttempt> findAllByStatusAndEffectiveDeadlineAtBefore(AttemptStatus status, Instant cutoff);
    List<ExamAttempt> findAllByEstablishmentIdAndLearnerId(UUID establishmentId, UUID learnerId);
}
