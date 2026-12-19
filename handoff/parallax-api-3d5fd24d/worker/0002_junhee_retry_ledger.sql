-- Never modify the original creator_nai_one_shot table or its -01 row.
CREATE TABLE IF NOT EXISTS creator_nai_one_shot_v2 (
  purpose TEXT PRIMARY KEY NOT NULL CHECK (purpose='debut-t20-junhee-profile-02'),
  run_id TEXT NOT NULL UNIQUE,
  claimed_ms INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('claimed', 'complete', 'unconfirmed'))
);
