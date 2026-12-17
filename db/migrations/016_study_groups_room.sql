ALTER TABLE habit_groups
  ADD COLUMN IF NOT EXISTS weekly_goal_sessions integer NOT NULL DEFAULT 20 CHECK (weekly_goal_sessions BETWEEN 1 AND 500),
  ADD COLUMN IF NOT EXISTS invite_code text UNIQUE;

UPDATE habit_groups
SET invite_code = upper(substr(replace(id::text, '-', ''), 1, 8))
WHERE visibility = 'private' AND invite_code IS NULL;

CREATE TABLE IF NOT EXISTS study_group_posts (
  id uuid PRIMARY KEY,
  group_id uuid NOT NULL REFERENCES habit_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  post_type text NOT NULL DEFAULT 'update' CHECK (post_type IN ('question', 'note', 'update')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS study_group_posts_group_created_idx
  ON study_group_posts(group_id, created_at DESC);

CREATE INDEX IF NOT EXISTS focus_sessions_group_presence_idx
  ON focus_sessions(user_id, status, ends_at DESC);