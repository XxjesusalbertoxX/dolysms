-- 04_user_keys.sql
-- RSA public keys for end-to-end encryption

CREATE TABLE IF NOT EXISTS user_keys (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    public_key TEXT NOT NULL,
    key_version INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Each user can have multiple keys but only one active
    CONSTRAINT unique_active_key_per_user UNIQUE (user_id, is_active) 
        DEFERRABLE INITIALLY DEFERRED
);

-- Index for active key lookups
CREATE INDEX IF NOT EXISTS idx_user_keys_user_active ON user_keys(user_id, is_active) WHERE is_active = TRUE;

-- Drop the constraint and recreate properly (PostgreSQL doesn't support partial unique constraints directly)
ALTER TABLE user_keys DROP CONSTRAINT IF EXISTS unique_active_key_per_user;

-- Create a partial unique index instead
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_key_per_user 
    ON user_keys(user_id) 
    WHERE is_active = TRUE;
