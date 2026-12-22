-- Vocalhive backend schema (PostgreSQL).
-- Docker runs this file from ./init-scripts on first start.
-- On a local database, run it once with: psql -f init-scripts/001_schema.sql

CREATE TABLE IF NOT EXISTS users (
  user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone_number TEXT UNIQUE,
  password_hash TEXT,
  date_of_birth DATE,
  accepted_terms BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_url TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'local',
  provider_id TEXT,
  balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  user_type TEXT NOT NULL DEFAULT 'user',
  kyc_level INTEGER NOT NULL DEFAULT 0,
  bvn TEXT,
  nin TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_provider_unique
  ON users (auth_provider, provider_id)
  WHERE provider_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
  address TEXT,
  city TEXT,
  state TEXT,
  country TEXT,
  image TEXT
);
