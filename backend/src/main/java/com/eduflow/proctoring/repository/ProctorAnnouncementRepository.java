package com.eduflow.proctoring.repository;

import com.eduflow.proctoring.domain.ProctorAnnouncement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProctorAnnouncementRepository extends JpaRepository<ProctorAnnouncement, UUID> {
    List<ProctorAnnouncement> findAllByExamIdOrderByCreatedAtDesc(UUID examId);
}
