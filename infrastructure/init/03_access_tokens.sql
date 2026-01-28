-- 03_access_tokens.sql
-- Access tokens for API authentication (AdonisJS auth)

CREATE TABLE IF NOT EXISTS auth_access_tokens (
    id SERIAL PRIMARY KEY,
    tokenable_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    hash VARCHAR(255) NOT NULL,
    abilities TEXT NOT NULL DEFAULT '["*"]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE
);

-- Index for token lookups
CREATE INDEX IF NOT EXISTS idx_access_tokens_tokenable ON auth_access_tokens(tokenable_id);
