package com.eduflow.exam.repository;

import com.eduflow.exam.domain.ExamAnswer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamAnswerRepository extends JpaRepository<ExamAnswer, UUID> {
    List<ExamAnswer> findAllByAttemptId(UUID attemptId);
    List<ExamAnswer> findAllByAttemptIdIn(List<UUID> attemptIds);
    Optional<ExamAnswer> findByAttemptIdAndQuestionId(UUID attemptId, UUID questionId);
}
