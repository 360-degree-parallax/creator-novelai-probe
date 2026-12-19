-- Private, dedicated Junhee single-generation ledger. Never delete or reset its row.
CREATE TABLE IF NOT EXISTS creator_nai_one_shot (
  purpose TEXT PRIMARY KEY NOT NULL CHECK (purpose='debut-t20-junhee-profile-01'),
  run_id TEXT NOT NULL UNIQUE,
  claimed_ms INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('claimed', 'complete', 'unconfirmed'))
);
