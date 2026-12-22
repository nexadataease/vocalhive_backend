-- Wallet tables for the Vocalhive backend (PostgreSQL).
-- Run this file after 001_schema.sql.

CREATE TABLE IF NOT EXISTS wallets (
  wallet_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
  cash_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  cash_pending NUMERIC(14, 2) NOT NULL DEFAULT 0,
  coin_purchased INTEGER NOT NULL DEFAULT 0,
  coin_earned INTEGER NOT NULL DEFAULT 0,
  coin_promotional INTEGER NOT NULL DEFAULT 0,
  coin_pending INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  amount_cash NUMERIC(14, 2),
  amount_coins INTEGER,
  tone TEXT NOT NULL DEFAULT 'positive',
  status TEXT NOT NULL DEFAULT 'Completed',
  reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS wallet_transactions_user_created_idx
  ON wallet_transactions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS coin_packages (
  package_id TEXT PRIMARY KEY,
  coins INTEGER NOT NULL,
  price NUMERIC(12, 2) NOT NULL,
  bonus_percent INTEGER NOT NULL DEFAULT 0,
  popular BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO coin_packages
  (package_id, coins, price, bonus_percent, popular, sort_order)
VALUES
  ('coins_500', 500, 500, 10, FALSE, 1),
  ('coins_1000', 1000, 1000, 10, TRUE, 2),
  ('coins_2500', 2500, 2500, 10, FALSE, 3),
  ('coins_5000', 5000, 5000, 10, FALSE, 4)
ON CONFLICT (package_id) DO NOTHING;
