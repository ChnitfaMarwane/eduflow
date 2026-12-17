package com.eduflow.exam.repository;

import com.eduflow.exam.domain.Difficulty;
import com.eduflow.exam.domain.QuestionBankItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface QuestionBankRepository extends JpaRepository<QuestionBankItem, UUID> {
    List<QuestionBankItem> findAllByEstablishmentIdAndCourseIdOrderByCreatedAtAsc(UUID establishmentId, UUID courseId);
    List<QuestionBankItem> findAllByEstablishmentIdAndCourseIdAndDifficulty(UUID establishmentId, UUID courseId, Difficulty difficulty);
    List<QuestionBankItem> findAllByIdIn(List<UUID> ids);
    Optional<QuestionBankItem> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
}
