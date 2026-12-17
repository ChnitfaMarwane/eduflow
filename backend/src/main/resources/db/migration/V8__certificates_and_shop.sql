-- =============================================================================
-- V8: Verifiable Certificates & Learner Reward Shop
-- =============================================================================

-- 1. Verifiable Certificates (cryptographically signed with HMAC-SHA256)
CREATE TABLE certificates (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID             NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    learner_id        UUID             NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    course_id         UUID             NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    verification_code VARCHAR(64)      NOT NULL,
    learner_full_name VARCHAR(255)     NOT NULL,
    course_title      VARCHAR(255)     NOT NULL,
    course_code       VARCHAR(64)      NOT NULL,
    final_score       DOUBLE PRECISION,
    signature_hash    VARCHAR(128)     NOT NULL,
    status            VARCHAR(24)      NOT NULL DEFAULT 'VALID',
    issued_at         TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    revoked_at        TIMESTAMPTZ,
    created_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_certificates_verification_code UNIQUE (verification_code),
    CONSTRAINT uq_certificates_learner_course UNIQUE (learner_id, course_id),
    CONSTRAINT chk_certificates_status CHECK (status IN ('VALID', 'REVOKED'))
);

CREATE INDEX idx_certificates_learner ON certificates (learner_id, issued_at DESC);
CREATE INDEX idx_certificates_establishment_course ON certificates (establishment_id, course_id);

-- 2. Learner Reward Shop Catalog Items (platform-wide cosmetic & streak items)
CREATE TABLE shop_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_key    VARCHAR(64)  NOT NULL,
    name        VARCHAR(128) NOT NULL,
    description TEXT,
    category    VARCHAR(32)  NOT NULL,
    price_coins INTEGER      NOT NULL,
    icon_emoji  VARCHAR(16),
    rarity      VARCHAR(24)  NOT NULL DEFAULT 'COMMON',
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_shop_items_item_key UNIQUE (item_key),
    CONSTRAINT chk_shop_items_category CHECK (category IN ('AVATAR_FRAME', 'PROFILE_TITLE', 'MAP_THEME', 'STREAK_FREEZE')),
    CONSTRAINT chk_shop_items_price_coins CHECK (price_coins >= 0),
    CONSTRAINT chk_shop_items_rarity CHECK (rarity IN ('COMMON', 'RARE', 'EPIC', 'LEGENDARY'))
);

CREATE INDEX idx_shop_items_active_category ON shop_items (active, category);

-- 3. Learner Inventory (owned shop items, quantities for consumables, equipped state)
CREATE TABLE learner_inventory (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id UUID        NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    learner_id       UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    shop_item_id     UUID        NOT NULL REFERENCES shop_items (id) ON DELETE CASCADE,
    quantity         INTEGER     NOT NULL DEFAULT 1,
    equipped         BOOLEAN     NOT NULL DEFAULT FALSE,
    purchased_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_learner_inventory_learner_item UNIQUE (learner_id, shop_item_id),
    CONSTRAINT chk_learner_inventory_quantity CHECK (quantity >= 0)
);

CREATE INDEX idx_learner_inventory_learner ON learner_inventory (learner_id);
CREATE INDEX idx_learner_inventory_learner_equipped ON learner_inventory (learner_id, equipped);
