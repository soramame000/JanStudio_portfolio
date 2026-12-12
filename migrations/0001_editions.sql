PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS edition_catalog (
  work_id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  edition_limit INTEGER NOT NULL CHECK (edition_limit BETWEEN 1 AND 200)
);
CREATE TABLE IF NOT EXISTS editions (
  work_id TEXT NOT NULL REFERENCES edition_catalog(work_id),
  number INTEGER NOT NULL CHECK (number > 0),
  state TEXT NOT NULL DEFAULT 'available' CHECK (state IN ('available','reserved','collected')),
  reservation_id TEXT UNIQUE,
  PRIMARY KEY (work_id, number)
);
CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL,
  number INTEGER NOT NULL,
  size_id TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  shipping_amount INTEGER NOT NULL CHECK (shipping_amount >= 0),
  fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('creating','open','pending','paid','expired','failed','review')),
  customer_id TEXT,
  checkout_id TEXT UNIQUE,
  checkout_url TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('test','live')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS reservation_review ON reservations(status, expires_at);
CREATE TABLE IF NOT EXISTS stripe_events (id TEXT PRIMARY KEY, checkout_id TEXT NOT NULL, received_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS request_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS private_viewings (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, work_id TEXT NOT NULL,
  message TEXT NOT NULL, wall_key TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
  consent_version TEXT NOT NULL
);
