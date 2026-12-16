ALTER TABLE focus_sessions
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS paused_seconds integer NOT NULL DEFAULT 0 CHECK (paused_seconds >= 0),
  ADD COLUMN IF NOT EXISTS paused_remaining_seconds integer CHECK (paused_remaining_seconds IS NULL OR paused_remaining_seconds >= 0);

ALTER TABLE focus_sessions DROP CONSTRAINT IF EXISTS focus_sessions_status_check;
ALTER TABLE focus_sessions ADD CONSTRAINT focus_sessions_status_check
  CHECK (status IN ('active', 'paused', 'completed', 'abandoned'));

DROP INDEX IF EXISTS focus_sessions_one_active_per_user_idx;
CREATE UNIQUE INDEX focus_sessions_one_active_per_user_idx
  ON focus_sessions(user_id)
  WHERE status IN ('active', 'paused');

CREATE INDEX IF NOT EXISTS focus_sessions_paused_at_idx
  ON focus_sessions(paused_at)
  WHERE status = 'paused';
