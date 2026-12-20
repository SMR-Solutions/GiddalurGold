-- Admin-managed daily bullion rates (singleton row id = 1)
CREATE TABLE IF NOT EXISTS metal_rates (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  gold_24k_per_gram NUMERIC(10, 2) NOT NULL CHECK (gold_24k_per_gram > 0),
  silver_per_gram NUMERIC(10, 2) NOT NULL CHECK (silver_per_gram > 0),
  updated_by_email TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
