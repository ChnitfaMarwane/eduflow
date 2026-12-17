-- =============================================================================
-- V2: Phase 1 — Auth, 5 Roles, Multi-Tenant Groups, Versioned Curriculum,
--     Compound Prerequisites, Enrollments (Quotas/Waitlists), Lesson Progress
-- =============================================================================

-- 1. Users (strictly scoped to establishment_id)
CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id    UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    email               VARCHAR(255) NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    full_name           VARCHAR(255) NOT NULL,
    role                VARCHAR(32)  NOT NULL,
    preferred_language  VARCHAR(10)  NOT NULL DEFAULT 'en',
    active              BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_users_establishment_email UNIQUE (establishment_id, email),
    CONSTRAINT chk_users_role CHECK (role IN ('LEARNER', 'INSTRUCTOR', 'PEDAGOGICAL_MANAGER', 'PROCTOR', 'ADMIN')),
    CONSTRAINT chk_users_preferred_lang CHECK (preferred_language IN ('en', 'fr'))
);

CREATE INDEX idx_users_establishment_role ON users (establishment_id, role);
CREATE INDEX idx_users_email ON users (email);

-- 2. Refresh Tokens (hashed at rest, rotated on use)
CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash  VARCHAR(128) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ  NOT NULL,
    revoked_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);

-- 3. Student Groups & Instructor Group Assignment (Strict Instructor Group Isolation)
CREATE TABLE student_groups (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    code              VARCHAR(64)  NOT NULL,
    name              VARCHAR(255) NOT NULL,
    academic_year     VARCHAR(32)  NOT NULL,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_groups_est_code UNIQUE (establishment_id, code)
);

CREATE TABLE group_memberships (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id    UUID        NOT NULL REFERENCES student_groups (id) ON DELETE CASCADE,
    learner_id  UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_group_membership UNIQUE (group_id, learner_id)
);

CREATE TABLE group_instructors (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id       UUID        NOT NULL REFERENCES student_groups (id) ON DELETE CASCADE,
    instructor_id  UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    assigned_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_group_instructor UNIQUE (group_id, instructor_id)
);

CREATE INDEX idx_group_instructors_instructor ON group_instructors (instructor_id);
CREATE INDEX idx_group_memberships_learner ON group_memberships (learner_id);

-- 4. Versioned Curricula (Draft / Published / Archived)
CREATE TABLE curricula (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id    UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    stable_key          VARCHAR(100) NOT NULL,
    version_number      INTEGER      NOT NULL DEFAULT 1,
    title               VARCHAR(255) NOT NULL,
    description         TEXT,
    publication_status  VARCHAR(24)  NOT NULL DEFAULT 'DRAFT',
    published_at        TIMESTAMPTZ,
    created_by          UUID         REFERENCES users (id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_curricula_est_key_ver UNIQUE (establishment_id, stable_key, version_number),
    CONSTRAINT chk_curricula_status CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'))
);

CREATE INDEX idx_curricula_est_status ON curricula (establishment_id, publication_status);

-- 5. Semesters
CREATE TABLE semesters (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    curriculum_id     UUID         NOT NULL REFERENCES curricula (id) ON DELETE CASCADE,
    stable_key        VARCHAR(100) NOT NULL,
    title             VARCHAR(255) NOT NULL,
    order_index       INTEGER      NOT NULL DEFAULT 1,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_semesters_curriculum_key UNIQUE (curriculum_id, stable_key)
);

-- 6. Courses (Instructor-selected content language + per-course gamificationConfig + compound prerequisites)
CREATE TABLE courses (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id     UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    semester_id          UUID         REFERENCES semesters (id) ON DELETE SET NULL,
    stable_key           VARCHAR(100) NOT NULL,
    version_number       INTEGER      NOT NULL DEFAULT 1,
    code                 VARCHAR(64)  NOT NULL,
    title                VARCHAR(255) NOT NULL,
    description          TEXT,
    language             VARCHAR(16)  NOT NULL DEFAULT 'en',
    publication_status   VARCHAR(24)  NOT NULL DEFAULT 'DRAFT',
    max_capacity         INTEGER,
    access_code          VARCHAR(64),
    gamification_config  JSONB        NOT NULL DEFAULT '{"enabled":true,"xpEnabled":true,"leaguesEnabled":true,"dailyQuestsEnabled":true,"badgesEnabled":true,"ambushQuestionsEnabled":true}'::jsonb,
    prerequisite_rule    JSONB,
    instructor_id        UUID         REFERENCES users (id) ON DELETE SET NULL,
    published_at         TIMESTAMPTZ,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_courses_est_key_ver UNIQUE (establishment_id, stable_key, version_number),
    CONSTRAINT chk_courses_status CHECK (publication_status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    CONSTRAINT chk_courses_capacity CHECK (max_capacity IS NULL OR max_capacity > 0)
);

CREATE INDEX idx_courses_est_status ON courses (establishment_id, publication_status);
CREATE INDEX idx_courses_semester ON courses (semester_id);
CREATE UNIQUE INDEX uq_courses_est_access_code ON courses (establishment_id, access_code) WHERE access_code IS NOT NULL;

-- 7. Course Modules
CREATE TABLE course_modules (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id   UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id          UUID         NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    stable_key         VARCHAR(100) NOT NULL,
    title              VARCHAR(255) NOT NULL,
    description        TEXT,
    order_index        INTEGER      NOT NULL DEFAULT 1,
    prerequisite_rule  JSONB,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_modules_course_key UNIQUE (course_id, stable_key)
);

-- 8. Lessons (with 3 key takeaways + compound prerequisites)
CREATE TABLE lessons (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id        UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    module_id               UUID         NOT NULL REFERENCES course_modules (id) ON DELETE CASCADE,
    stable_key              VARCHAR(100) NOT NULL,
    title                   VARCHAR(255) NOT NULL,
    content_markdown        TEXT         NOT NULL DEFAULT '',
    lesson_type             VARCHAR(24)  NOT NULL DEFAULT 'ARTICLE',
    estimated_minutes       INTEGER      NOT NULL DEFAULT 15,
    video_duration_seconds  INTEGER      NOT NULL DEFAULT 0,
    key_takeaways           JSONB        NOT NULL DEFAULT '[]'::jsonb,
    order_index             INTEGER      NOT NULL DEFAULT 1,
    prerequisite_rule       JSONB,
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_lessons_module_key UNIQUE (module_id, stable_key),
    CONSTRAINT chk_lessons_type CHECK (lesson_type IN ('ARTICLE', 'VIDEO', 'QUIZ', 'PRACTICE'))
);

CREATE INDEX idx_lessons_module_order ON lessons (module_id, order_index);

-- 9. Enrollments (Individual, Group CSV, Access Code, Purchase + Quotas & Waitlists)
CREATE TABLE enrollments (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    learner_id        UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    course_id         UUID        NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    group_id          UUID        REFERENCES student_groups (id) ON DELETE SET NULL,
    source            VARCHAR(24) NOT NULL DEFAULT 'INDIVIDUAL',
    status            VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    enrolled_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at        TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_enrollments_learner_course UNIQUE (learner_id, course_id),
    CONSTRAINT chk_enrollments_source CHECK (source IN ('INDIVIDUAL', 'GROUP_CSV', 'ACCESS_CODE', 'PURCHASE')),
    CONSTRAINT chk_enrollments_status CHECK (status IN ('ACTIVE', 'WAITLISTED', 'COMPLETED', 'DROPPED'))
);

CREATE INDEX idx_enrollments_est_course_status ON enrollments (establishment_id, course_id, status);
CREATE INDEX idx_enrollments_learner ON enrollments (learner_id);

-- 10. Lesson Progress (Status, Cumulative Active Time, Video Resume Position, Score)
CREATE TABLE lesson_progress (
    id                             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id               UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    learner_id                     UUID             NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    lesson_id                      UUID             NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    lesson_stable_key              VARCHAR(100)     NOT NULL,
    course_stable_key              VARCHAR(100)     NOT NULL,
    status                         VARCHAR(24)      NOT NULL DEFAULT 'NOT_STARTED',
    cumulative_active_seconds      INTEGER          NOT NULL DEFAULT 0,
    video_resume_position_seconds  INTEGER          NOT NULL DEFAULT 0,
    score_percentage               DOUBLE PRECISION,
    completed_at                   TIMESTAMPTZ,
    created_at                     TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at                     TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_lesson_progress_learner_lesson UNIQUE (learner_id, lesson_id),
    CONSTRAINT chk_lesson_progress_status CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED')),
    CONSTRAINT chk_lesson_progress_score CHECK (score_percentage IS NULL OR (score_percentage >= 0 AND score_percentage <= 100))
);

CREATE INDEX idx_lesson_progress_learner_keys ON lesson_progress (learner_id, course_stable_key, lesson_stable_key);
