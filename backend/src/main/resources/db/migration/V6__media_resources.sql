-- =============================================================================
-- V6: Media & Course Resources Pipeline (SeaweedFS S3 + Local Fallback)
-- =============================================================================

CREATE TABLE media_resources (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID         NOT NULL REFERENCES establishments (id) ON DELETE RESTRICT,
    course_id         UUID         NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    lesson_id         UUID         REFERENCES lessons (id) ON DELETE SET NULL,
    uploaded_by       UUID         NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    title             VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    content_type      VARCHAR(128) NOT NULL,
    resource_kind     VARCHAR(24)  NOT NULL,
    size_bytes        BIGINT       NOT NULL,
    storage_bucket    VARCHAR(128) NOT NULL,
    storage_key       VARCHAR(512) NOT NULL,
    storage_provider  VARCHAR(16)  NOT NULL DEFAULT 'LOCAL',
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_media_resources_kind
        CHECK (resource_kind IN ('PDF', 'SLIDES', 'VIDEO', 'ARCHIVE', 'OTHER')),
    CONSTRAINT chk_media_resources_provider
        CHECK (storage_provider IN ('S3', 'LOCAL')),
    CONSTRAINT chk_media_resources_size_non_negative
        CHECK (size_bytes >= 0)
);

CREATE INDEX idx_media_resources_course_lesson ON media_resources (course_id, lesson_id);
CREATE INDEX idx_media_resources_establishment ON media_resources (establishment_id);
