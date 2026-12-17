-- =============================================================================
-- V7: Virtual Classrooms (Jitsi Meet) & Live Attendance Tracking
-- =============================================================================

CREATE TABLE virtual_classrooms (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id    UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id           UUID         NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    group_id            UUID         REFERENCES student_groups (id) ON DELETE SET NULL,
    host_instructor_id  UUID         NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    title               VARCHAR(255) NOT NULL,
    description         TEXT,
    room_slug           VARCHAR(128) NOT NULL,
    jitsi_domain        VARCHAR(255) NOT NULL DEFAULT 'meet.jit.si',
    status              VARCHAR(24)  NOT NULL DEFAULT 'SCHEDULED',
    scheduled_start     TIMESTAMPTZ  NOT NULL,
    scheduled_end       TIMESTAMPTZ,
    started_at          TIMESTAMPTZ,
    ended_at            TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_virtual_classrooms_room_slug UNIQUE (room_slug),
    CONSTRAINT chk_virtual_classrooms_status CHECK (status IN ('SCHEDULED', 'LIVE', 'ENDED')),
    CONSTRAINT chk_virtual_classrooms_schedule CHECK (scheduled_end IS NULL OR scheduled_end >= scheduled_start)
);

CREATE INDEX idx_virtual_classrooms_est_status_start
    ON virtual_classrooms (establishment_id, status, scheduled_start DESC);
CREATE INDEX idx_virtual_classrooms_est_course
    ON virtual_classrooms (establishment_id, course_id);
CREATE INDEX idx_virtual_classrooms_host
    ON virtual_classrooms (host_instructor_id);

CREATE TABLE classroom_attendance (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    classroom_id      UUID        NOT NULL REFERENCES virtual_classrooms (id) ON DELETE CASCADE,
    learner_id        UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    joined_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at           TIMESTAMPTZ,
    duration_seconds  INTEGER     NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_classroom_attendance_duration CHECK (duration_seconds >= 0)
);

CREATE INDEX idx_classroom_attendance_classroom_learner
    ON classroom_attendance (classroom_id, learner_id);
CREATE INDEX idx_classroom_attendance_est_classroom
    ON classroom_attendance (establishment_id, classroom_id);
