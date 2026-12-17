package com.eduflow.auth.domain;

public enum Role {
    LEARNER,
    INSTRUCTOR,
    PEDAGOGICAL_MANAGER,
    PROCTOR,
    ADMIN;

    public String asAuthority() {
        return "ROLE_" + name();
    }
}
