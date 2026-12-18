-- Design only, do not run against an existing service. Separate owner-approved private binding.
CREATE TABLE IF NOT EXISTS creator_nai_one_shot (
  purpose TEXT PRIMARY KEY NOT NULL,
  run_id TEXT NOT NULL UNIQUE,
  claimed_ms INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('claimed', 'complete', 'unconfirmed'))
);
-- On verified, purpose-bound zero authorization:
-- INSERT INTO creator_nai_one_shot (purpose,run_id,claimed_ms,state)
-- VALUES (?, ?, ?, 'claimed') ON CONFLICT DO NOTHING;
-- Only meta.changes === 1 may proceed. No deletes, retry, or TTL;
-- changing a claimed purpose requires new separately reviewed scope.
