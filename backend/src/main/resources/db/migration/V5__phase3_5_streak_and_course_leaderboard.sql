-- =============================================================================
-- V5: Phase 3.5 — 7-Day Rolling Streak Rewards, General Daily Quests,
--     and Local Course Leaderboards (per-course XP tracking)
-- =============================================================================

-- 1. Add rolling login streak & 7-day cycle progression columns to player_profiles
ALTER TABLE player_profiles
    ADD COLUMN login_streak   INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN longest_streak INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN cycle_day      INTEGER NOT NULL DEFAULT 0;

ALTER TABLE player_profiles
    ADD CONSTRAINT chk_player_profiles_login_streak CHECK (login_streak >= 0),
    ADD CONSTRAINT chk_player_profiles_longest_streak CHECK (longest_streak >= 0),
    ADD CONSTRAINT chk_player_profiles_cycle_day CHECK (cycle_day >= 0 AND cycle_day <= 7);

-- 2. Extend daily_quests quest_type constraint to support general platform-wide practice quests
ALTER TABLE daily_quests
    DROP CONSTRAINT IF EXISTS chk_daily_quests_type;

ALTER TABLE daily_quests
    ADD CONSTRAINT chk_daily_quests_type
        CHECK (quest_type IN ('COMPLETE_LESSON', 'DEFEAT_BOSS', 'ACTIVE_MINUTES', 'QUICK_RECAP', 'PRACTICE_QUESTIONS'));

-- 3. Per-course XP tracking table backing Local Course Leaderboards alongside Redis Sorted Sets
CREATE TABLE course_xp (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id        UUID        NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    user_id          UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    xp               BIGINT      NOT NULL DEFAULT 0,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_course_xp_course_user UNIQUE (course_id, user_id),
    CONSTRAINT chk_course_xp_non_negative CHECK (xp >= 0)
);

CREATE INDEX idx_course_xp_est_course_xp ON course_xp (establishment_id, course_id, xp DESC);
CREATE INDEX idx_course_xp_user ON course_xp (user_id);
