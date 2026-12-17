package com.eduflow.auth.repository;

import com.eduflow.auth.domain.StudentGroup;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentGroupRepository extends JpaRepository<StudentGroup, UUID> {
    List<StudentGroup> findAllByEstablishmentIdOrderByCodeAsc(UUID establishmentId);
    Optional<StudentGroup> findByIdAndEstablishmentId(UUID id, UUID establishmentId);
    Optional<StudentGroup> findByEstablishmentIdAndCode(UUID establishmentId, String code);
    List<StudentGroup> findAllByIdInAndEstablishmentIdOrderByCodeAsc(List<UUID> ids, UUID establishmentId);
}
