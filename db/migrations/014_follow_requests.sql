-- DailyStreak Community Release 1: private-profile follow requests.
CREATE TABLE IF NOT EXISTS follow_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (requester_id <> recipient_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS follow_requests_one_pending_pair_idx
  ON follow_requests(requester_id, recipient_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS follow_requests_inbox_idx
  ON follow_requests(recipient_id, created_at DESC)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS follow_requests_outbox_idx
  ON follow_requests(requester_id, created_at DESC)
  WHERE status = 'pending';
