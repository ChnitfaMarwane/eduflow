package com.eduflow.exam.repository;

import com.eduflow.exam.domain.ExamAccommodation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExamAccommodationRepository extends JpaRepository<ExamAccommodation, UUID> {
    Optional<ExamAccommodation> findByExamIdAndLearnerId(UUID examId, UUID learnerId);
    List<ExamAccommodation> findAllByExamId(UUID examId);
}
