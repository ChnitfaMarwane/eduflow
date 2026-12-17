-- =============================================================================
-- V3: Phase 2 — High-Stakes Exam Engine, Proctoring Radar, Similarity Detection,
--     Auto/Double-Blind Grading, Weighted Formulas, Jury Validation & Rectifications
-- =============================================================================

-- 1. Question Bank (by course, topic, difficulty, 8 question types)
CREATE TABLE question_bank (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id         UUID             NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    topic             VARCHAR(128)     NOT NULL,
    difficulty        VARCHAR(16)      NOT NULL,
    question_type     VARCHAR(24)      NOT NULL,
    prompt            TEXT             NOT NULL,
    options_json      JSONB            NOT NULL DEFAULT '[]'::jsonb,
    answer_key_json   JSONB            NOT NULL DEFAULT '{}'::jsonb,
    rubric_text       TEXT,
    points            DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    stats_json        JSONB            NOT NULL DEFAULT '{}'::jsonb,
    created_by        UUID             REFERENCES users (id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_qb_difficulty CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
    CONSTRAINT chk_qb_type CHECK (question_type IN (
        'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE',
        'FILL_IN_BLANK', 'MATCHING', 'FREE_TEXT', 'CODE', 'FILE_UPLOAD'
    )),
    CONSTRAINT chk_qb_points CHECK (points > 0)
);

CREATE INDEX idx_qb_est_course_diff ON question_bank (establishment_id, course_id, difficulty);

-- 2. Exams (At-rest AES-256-GCM encrypted subject payload until opening window)
CREATE TABLE exams (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id          UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id                 UUID             NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    title                     VARCHAR(255)     NOT NULL,
    description               TEXT,
    exam_mode                 VARCHAR(24)      NOT NULL DEFAULT 'OFFICIAL_PROCTORED',
    opens_at                  TIMESTAMPTZ      NOT NULL,
    closes_at                 TIMESTAMPTZ      NOT NULL,
    duration_minutes          INTEGER          NOT NULL,
    max_score                 DOUBLE PRECISION NOT NULL DEFAULT 20.0,
    selection_policy_json     JSONB            NOT NULL DEFAULT '{"easyCount":2,"mediumCount":2,"hardCount":1}'::jsonb,
    shuffle_questions         BOOLEAN          NOT NULL DEFAULT TRUE,
    shuffle_options           BOOLEAN          NOT NULL DEFAULT TRUE,
    encrypted_subject_payload TEXT,
    prerequisite_rule         JSONB,
    published                 BOOLEAN          NOT NULL DEFAULT TRUE,
    double_blind_enabled      BOOLEAN          NOT NULL DEFAULT FALSE,
    jury_validated            BOOLEAN          NOT NULL DEFAULT FALSE,
    jury_validated_by         UUID             REFERENCES users (id) ON DELETE SET NULL,
    jury_validated_at         TIMESTAMPTZ,
    grades_published          BOOLEAN          NOT NULL DEFAULT FALSE,
    created_by                UUID             REFERENCES users (id) ON DELETE SET NULL,
    created_at                TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_exams_mode CHECK (exam_mode IN ('OFFICIAL_PROCTORED', 'PRACTICE_QUIZ')),
    CONSTRAINT chk_exams_duration CHECK (duration_minutes > 0),
    CONSTRAINT chk_exams_window CHECK (closes_at > opens_at)
);

CREATE INDEX idx_exams_est_course ON exams (establishment_id, course_id);

-- 3. Candidate Accommodations (Extra Time for Candidates with Disabilities)
CREATE TABLE exam_accommodations (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id     UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    exam_id              UUID        NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
    learner_id           UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    extra_minutes        INTEGER     NOT NULL DEFAULT 0,
    reason               VARCHAR(255),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_exam_accommodation UNIQUE (exam_id, learner_id),
    CONSTRAINT chk_accommodation_minutes CHECK (extra_minutes >= 0)
);

-- 4. Exam Attempts (Single attempt per learner for official exams + Authoritative Server Timer)
CREATE TABLE exam_attempts (
    id                            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id              UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    exam_id                       UUID             NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
    learner_id                    UUID             NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    status                        VARCHAR(24)      NOT NULL DEFAULT 'IN_PROGRESS',
    server_started_at             TIMESTAMPTZ      NOT NULL,
    base_duration_seconds         INTEGER          NOT NULL,
    accommodation_extra_seconds   INTEGER          NOT NULL DEFAULT 0,
    proctor_granted_extra_seconds INTEGER          NOT NULL DEFAULT 0,
    effective_deadline_at         TIMESTAMPTZ      NOT NULL,
    submitted_at                  TIMESTAMPTZ,
    question_order_json           JSONB            NOT NULL DEFAULT '[]'::jsonb,
    option_order_json             JSONB            NOT NULL DEFAULT '{}'::jsonb,
    auto_score                    DOUBLE PRECISION,
    manual_score                  DOUBLE PRECISION,
    final_score                   DOUBLE PRECISION,
    max_possible_points           DOUBLE PRECISION NOT NULL DEFAULT 20.0,
    grading_status                VARCHAR(32)      NOT NULL DEFAULT 'PENDING',
    last_activity_at              TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    created_at                    TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at                    TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_exam_attempt_learner UNIQUE (exam_id, learner_id),
    CONSTRAINT chk_attempt_status CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'TIMED_OUT', 'INVALIDATED')),
    CONSTRAINT chk_attempt_grading CHECK (grading_status IN (
        'PENDING', 'AUTO_GRADED', 'UNDER_REVIEW', 'ARBITRATION_REQUIRED', 'GRADED', 'PUBLISHED'
    ))
);

CREATE INDEX idx_exam_attempts_exam_status ON exam_attempts (exam_id, status);
CREATE INDEX idx_exam_attempts_est_learner ON exam_attempts (establishment_id, learner_id);

-- 5. Exam Answers (Flushed in batches from Redis write-buffer)
CREATE TABLE exam_answers (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id        UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    attempt_id              UUID             NOT NULL REFERENCES exam_attempts (id) ON DELETE CASCADE,
    question_id             UUID             NOT NULL REFERENCES question_bank (id) ON DELETE RESTRICT,
    answer_payload_json     JSONB            NOT NULL DEFAULT '{}'::jsonb,
    client_saved_at         TIMESTAMPTZ,
    server_received_at      TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    response_time_ms        BIGINT           NOT NULL DEFAULT 0,
    client_sequence         BIGINT           NOT NULL DEFAULT 0,
    auto_points_awarded     DOUBLE PRECISION,
    manual_points_awarded   DOUBLE PRECISION,
    grader_comment          TEXT,
    created_at              TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_exam_answer_attempt_question UNIQUE (attempt_id, question_id)
);

CREATE INDEX idx_exam_answers_attempt ON exam_answers (attempt_id);

-- 6. Proctoring Incidents (Timestamped Anti-Cheat Audit Log)
CREATE TABLE proctoring_incidents (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    exam_id           UUID        NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
    attempt_id        UUID        NOT NULL REFERENCES exam_attempts (id) ON DELETE CASCADE,
    learner_id        UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    incident_type     VARCHAR(40) NOT NULL,
    severity          VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
    details           TEXT,
    client_timestamp  TIMESTAMPTZ,
    server_timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_incident_type CHECK (incident_type IN (
        'FULLSCREEN_EXIT', 'TAB_SWITCH', 'FOCUS_LOSS',
        'COPY_ATTEMPT', 'PASTE_ATTEMPT', 'CONTEXT_MENU', 'NETWORK_OFFLINE', 'NETWORK_RECONNECTED'
    )),
    CONSTRAINT chk_incident_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH'))
);

CREATE INDEX idx_proctoring_incidents_exam_attempt ON proctoring_incidents (exam_id, attempt_id);

-- 7. Proctor Announcements (Live messages broadcast to session)
CREATE TABLE proctor_announcements (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    exam_id           UUID        NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
    proctor_id        UUID        NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    message           TEXT        NOT NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Double-Blind Grading Reviews & Arbitration
CREATE TABLE grading_reviews (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    attempt_id        UUID             NOT NULL REFERENCES exam_attempts (id) ON DELETE CASCADE,
    grader_id         UUID             NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    grader_role_slot  VARCHAR(24)      NOT NULL,
    awarded_score     DOUBLE PRECISION NOT NULL,
    rubric_notes      TEXT,
    created_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_grading_review_slot UNIQUE (attempt_id, grader_role_slot),
    CONSTRAINT chk_grader_slot CHECK (grader_role_slot IN ('GRADER_1', 'GRADER_2', 'ARBITRATOR'))
);

-- 9. Configurable Weighted Final Course Grade Formulas (exams, assignments, participation)
CREATE TABLE course_grade_formulas (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id      UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id             UUID             NOT NULL UNIQUE REFERENCES courses (id) ON DELETE CASCADE,
    exam_weight           DOUBLE PRECISION NOT NULL DEFAULT 0.60,
    assignment_weight     DOUBLE PRECISION NOT NULL DEFAULT 0.30,
    participation_weight  DOUBLE PRECISION NOT NULL DEFAULT 0.10,
    created_at            TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_weights_positive CHECK (exam_weight >= 0 AND assignment_weight >= 0 AND participation_weight >= 0)
);

-- 10. Strictly Audited Grade Rectifications (Immutable change trail after publication)
CREATE TABLE grade_rectifications (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    attempt_id        UUID             NOT NULL REFERENCES exam_attempts (id) ON DELETE CASCADE,
    exam_id           UUID             NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
    learner_id        UUID             NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    old_score         DOUBLE PRECISION NOT NULL,
    new_score         DOUBLE PRECISION NOT NULL,
    reason            TEXT             NOT NULL,
    author_id         UUID             NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    author_name       VARCHAR(255)     NOT NULL,
    created_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_grade_rectifications_exam ON grade_rectifications (establishment_id, exam_id, created_at DESC);
CREATE INDEX idx_grade_rectifications_attempt ON grade_rectifications (attempt_id, created_at DESC);
