-- Retain creator_nai_one_shot and creator_nai_one_shot_v2, including both consumed rows.
CREATE TABLE IF NOT EXISTS creator_nai_one_shot_v3 (
  purpose TEXT PRIMARY KEY NOT NULL CHECK (purpose='debut-t20-junhee-profile-03'),
  run_id TEXT NOT NULL UNIQUE,
  claimed_ms INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('claimed', 'complete', 'unconfirmed'))
);
