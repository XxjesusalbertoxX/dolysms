-- 01_extensions.sql
-- Enable necessary PostgreSQL extensions

-- UUID generation for unique identifiers
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Cryptographic functions (for potential server-side operations)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
