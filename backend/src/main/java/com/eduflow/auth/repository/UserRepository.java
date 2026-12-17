package com.eduflow.auth.repository;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEstablishmentIdAndEmailIgnoreCase(UUID establishmentId, String email);
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEstablishmentIdAndEmailIgnoreCase(UUID establishmentId, String email);
    List<User> findAllByEstablishmentIdAndRole(UUID establishmentId, Role role);
    List<User> findAllByIdInAndEstablishmentId(List<UUID> ids, UUID establishmentId);
}
