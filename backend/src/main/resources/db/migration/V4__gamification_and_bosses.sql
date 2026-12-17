-- =============================================================================
-- V4: Phase 3 — Event-Driven Gamification Layer & Chapter Boss Progression
--     Strictly decoupled from official academic grading & proctored exam tables.
-- =============================================================================

-- 1. Tag lesson_progress completion source so analytics distinguish standard vs boss fast-track skips
ALTER TABLE lesson_progress
    ADD COLUMN completion_source VARCHAR(32) NOT NULL DEFAULT 'STANDARD';

ALTER TABLE lesson_progress
    ADD CONSTRAINT chk_lesson_progress_completion_source
        CHECK (completion_source IN ('STANDARD', 'COMPLETED_BY_BOSS_SKIP'));

-- 2. Player Profiles (decoupled from academic grading; stores UI skin, XP, level, rank, avatar, coins)
CREATE TABLE player_profiles (
    id                           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id             UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    user_id                      UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    ui_skin                      VARCHAR(16)  NOT NULL DEFAULT 'GAME',
    xp                           BIGINT       NOT NULL DEFAULT 0,
    level                        INTEGER      NOT NULL DEFAULT 1,
    rank_tier                    VARCHAR(16)  NOT NULL DEFAULT 'BRONZE',
    avatar_id                    VARCHAR(64)  NOT NULL DEFAULT 'explorer-1',
    coins                        INTEGER      NOT NULL DEFAULT 0,
    badges_json                  JSONB        NOT NULL DEFAULT '[]'::jsonb,
    last_daily_login_claim_date  DATE,
    last_active_hour_claim_date  DATE,
    created_at                   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_player_profiles_user UNIQUE (user_id),
    CONSTRAINT chk_player_profiles_ui_skin CHECK (ui_skin IN ('GAME', 'CLASSIC')),
    CONSTRAINT chk_player_profiles_rank_tier CHECK (rank_tier IN ('BRONZE', 'SILVER', 'GOLD', 'DIAMOND')),
    CONSTRAINT chk_player_profiles_xp CHECK (xp >= 0),
    CONSTRAINT chk_player_profiles_level CHECK (level >= 1),
    CONSTRAINT chk_player_profiles_coins CHECK (coins >= 0)
);

CREATE INDEX idx_player_profiles_est_xp ON player_profiles (establishment_id, xp DESC);
CREATE INDEX idx_player_profiles_est_tier ON player_profiles (establishment_id, rank_tier);

-- 3. Chapter Boss & Final Course Boss Encounters (Learning Mode — NEVER official proctored exams)
CREATE TABLE boss_encounters (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id       UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id              UUID         NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    module_id              UUID         REFERENCES course_modules (id) ON DELETE CASCADE,
    boss_type              VARCHAR(24)  NOT NULL,
    title                  VARCHAR(255) NOT NULL,
    subtitle               VARCHAR(255),
    theme_key              VARCHAR(64)  NOT NULL DEFAULT 'citadel',
    avatar_emoji           VARCHAR(16)  NOT NULL DEFAULT '🐉',
    max_hp                 INTEGER      NOT NULL DEFAULT 100,
    pass_threshold_pct     INTEGER      NOT NULL DEFAULT 70,
    xp_reward              INTEGER      NOT NULL DEFAULT 150,
    fast_track_bonus_xp    INTEGER      NOT NULL DEFAULT 75,
    coins_reward           INTEGER      NOT NULL DEFAULT 50,
    questions_json         JSONB        NOT NULL DEFAULT '[]'::jsonb,
    ambush_questions_json  JSONB        NOT NULL DEFAULT '[]'::jsonb,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_boss_encounters_type CHECK (boss_type IN ('CHAPTER_BOSS', 'FINAL_BOSS')),
    CONSTRAINT chk_boss_encounters_module_link CHECK (
        (boss_type = 'CHAPTER_BOSS' AND module_id IS NOT NULL)
        OR (boss_type = 'FINAL_BOSS' AND module_id IS NULL)
    ),
    CONSTRAINT chk_boss_encounters_threshold CHECK (pass_threshold_pct >= 1 AND pass_threshold_pct <= 100)
);

CREATE UNIQUE INDEX uq_boss_encounters_module ON boss_encounters (module_id) WHERE module_id IS NOT NULL;
CREATE UNIQUE INDEX uq_boss_encounters_course_final ON boss_encounters (course_id) WHERE boss_type = 'FINAL_BOSS';
CREATE INDEX idx_boss_encounters_course ON boss_encounters (course_id);

-- 4. Boss Attempt History
CREATE TABLE boss_attempts (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id       UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    learner_id             UUID             NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    boss_id                UUID             NOT NULL REFERENCES boss_encounters (id) ON DELETE CASCADE,
    course_id              UUID             NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    module_id              UUID             REFERENCES course_modules (id) ON DELETE CASCADE,
    score_percentage       DOUBLE PRECISION NOT NULL,
    correct_count          INTEGER          NOT NULL,
    total_questions        INTEGER          NOT NULL,
    victory                BOOLEAN          NOT NULL DEFAULT FALSE,
    fast_track_skip        BOOLEAN          NOT NULL DEFAULT FALSE,
    skipped_lessons_count  INTEGER          NOT NULL DEFAULT 0,
    ambush_triggered       BOOLEAN          NOT NULL DEFAULT FALSE,
    ambush_correct         BOOLEAN          NOT NULL DEFAULT FALSE,
    xp_awarded             INTEGER          NOT NULL DEFAULT 0,
    coins_awarded          INTEGER          NOT NULL DEFAULT 0,
    completed_at           TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    created_at             TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_boss_attempts_learner_course ON boss_attempts (learner_id, course_id, victory);
CREATE INDEX idx_boss_attempts_learner_boss ON boss_attempts (learner_id, boss_id, victory);

-- 5. Optional Course-Based Daily Quests
CREATE TABLE daily_quests (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    learner_id        UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    quest_date        DATE         NOT NULL,
    course_id         UUID         REFERENCES courses (id) ON DELETE SET NULL,
    course_code       VARCHAR(64),
    title             VARCHAR(255) NOT NULL,
    description       TEXT,
    quest_type        VARCHAR(32)  NOT NULL,
    target_count      INTEGER      NOT NULL DEFAULT 1,
    current_count     INTEGER      NOT NULL DEFAULT 0,
    xp_reward         INTEGER      NOT NULL DEFAULT 60,
    coins_reward      INTEGER      NOT NULL DEFAULT 25,
    completed         BOOLEAN      NOT NULL DEFAULT FALSE,
    claimed           BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_daily_quests_type CHECK (quest_type IN ('COMPLETE_LESSON', 'DEFEAT_BOSS', 'ACTIVE_MINUTES', 'QUICK_RECAP'))
);

CREATE INDEX idx_daily_quests_learner_date ON daily_quests (learner_id, quest_date);

-- 6. Daily Verified Active Learning Minutes (Persistent backing alongside Redis accumulator)
CREATE TABLE active_learning_daily (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id   UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    learner_id         UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    activity_date      DATE        NOT NULL,
    active_minutes     INTEGER     NOT NULL DEFAULT 0,
    last_heartbeat_at  TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_active_learning_daily_learner_date UNIQUE (learner_id, activity_date)
);
