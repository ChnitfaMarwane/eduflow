-- =============================================================================
-- V1: EduFlow Platform Foundation (Multi-Tenant Establishments & Audit Logs)
-- =============================================================================
-- PostgreSQL 15+ provides gen_random_uuid() natively.

CREATE TABLE establishments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code            VARCHAR(64)  NOT NULL UNIQUE,
    name            VARCHAR(255) NOT NULL,
    default_locale  VARCHAR(10)  NOT NULL DEFAULT 'en',
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_establishments_active ON establishments (active);

-- Immutable platform-wide audit trail (security, grading rectifications, exams)
CREATE TABLE audit_logs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    establishment_id  UUID         REFERENCES establishments (id) ON DELETE RESTRICT,
    actor_id          UUID,
    actor_role        VARCHAR(64),
    action            VARCHAR(128) NOT NULL,
    resource_type     VARCHAR(128) NOT NULL,
    resource_id       VARCHAR(128),
    details           JSONB        NOT NULL DEFAULT '{}'::jsonb,
    ip_address        VARCHAR(64),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_establishment_created
    ON audit_logs (establishment_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource
    ON audit_logs (resource_type, resource_id);

-- Default local development establishment anchor
INSERT INTO establishments (id, code, name, default_locale, active)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'EDUFLOW-MAIN',
    'EduFlow Academy',
    'en',
    TRUE
) ON CONFLICT (code) DO NOTHING;
