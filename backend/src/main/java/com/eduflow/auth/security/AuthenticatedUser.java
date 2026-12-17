package com.eduflow.auth.security;

import com.eduflow.auth.domain.Role;

import java.util.UUID;

/**
 * Stateless authenticated principal extracted from a verified JWT access token.
 */
public record AuthenticatedUser(
        UUID userId,
        UUID establishmentId,
        String email,
        String fullName,
        Role role
) {
    public boolean isInstructorOnly() {
        return role == Role.INSTRUCTOR;
    }

    public boolean canAuthorCurriculum() {
        return role == Role.INSTRUCTOR || role == Role.PEDAGOGICAL_MANAGER || role == Role.ADMIN;
    }

    public boolean canPublishCurriculum() {
        return role == Role.PEDAGOGICAL_MANAGER || role == Role.ADMIN || role == Role.INSTRUCTOR;
    }
}
