package com.eduflow.proctoring.repository;

import com.eduflow.proctoring.domain.ProctoringIncident;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProctoringIncidentRepository extends JpaRepository<ProctoringIncident, UUID> {
    List<ProctoringIncident> findAllByExamIdOrderByServerTimestampDesc(UUID examId);
    List<ProctoringIncident> findAllByAttemptIdOrderByServerTimestampDesc(UUID attemptId);
}
