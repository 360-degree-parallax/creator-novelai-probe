-- DRAFT. Do not run against an existing service. Separate owner-approved private D1 binding.
-- One row per job id, forever. No deletes, no retry, no TTL: a timed-out job stays consumed.
CREATE TABLE IF NOT EXISTS creator_nai_one_job (
  job_id TEXT PRIMARY KEY NOT NULL CHECK (job_id GLOB '[a-z0-9]*' AND length(job_id) BETWEEN 3 AND 64),
  payload_sha256 TEXT NOT NULL CHECK (length(payload_sha256) = 64),
  run_id TEXT NOT NULL UNIQUE,
  claimed_ms INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('claimed', 'complete', 'unconfirmed'))
);
-- Reserve (before any upstream call). Only meta.changes === 1 may proceed:
--   INSERT INTO creator_nai_one_job (job_id,payload_sha256,run_id,claimed_ms,state)
--   VALUES (?, ?, ?, ?, 'claimed') ON CONFLICT DO NOTHING;
-- Finish: UPDATE creator_nai_one_job SET state=? WHERE job_id=? AND state='claimed';
-- Changing a consumed job requires a new job id (a new reviewed jobs/<id>.json).
