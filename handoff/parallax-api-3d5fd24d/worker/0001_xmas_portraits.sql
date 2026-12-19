-- Dedicated Christmas project DB, never Junhee's D1. Never delete the portrait claim rows.
CREATE TABLE IF NOT EXISTS creator_nai_xmas_portraits (
  portrait_id TEXT PRIMARY KEY NOT NULL CHECK (portrait_id IN ('kwon-jaeha','seo-yiheon','yoon-taeo','jang-taegeon')),
  run_id TEXT NOT NULL UNIQUE,
  claimed_ms INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('claimed','complete','unconfirmed'))
);
