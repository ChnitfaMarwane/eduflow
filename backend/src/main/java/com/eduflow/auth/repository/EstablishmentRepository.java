package com.eduflow.auth.repository;

import com.eduflow.auth.domain.Establishment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface EstablishmentRepository extends JpaRepository<Establishment, UUID> {
    Optional<Establishment> findByCode(String code);
}
