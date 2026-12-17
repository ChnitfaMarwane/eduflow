package com.eduflow.certificate.repository;

import com.eduflow.certificate.domain.Certificate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CertificateRepository extends JpaRepository<Certificate, UUID> {
    List<Certificate> findAllByLearnerIdOrderByIssuedAtDesc(UUID learnerId);

    Optional<Certificate> findByLearnerIdAndCourseId(UUID learnerId, UUID courseId);

    Optional<Certificate> findByVerificationCodeIgnoreCase(String verificationCode);

    Optional<Certificate> findByIdAndEstablishmentId(UUID id, UUID establishmentId);

    boolean existsByVerificationCodeIgnoreCase(String verificationCode);
}
