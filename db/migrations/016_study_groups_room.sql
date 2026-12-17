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
CREATE OR REPLACE FUNCTION enforce_study_group_member_limit()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  current_members integer;
BEGIN
  IF EXISTS (SELECT 1 FROM group_memberships WHERE group_id = NEW.group_id AND user_id = NEW.user_id) THEN
    RETURN NEW;
  END IF;
  PERFORM 1 FROM habit_groups WHERE id = NEW.group_id FOR UPDATE;
  SELECT COUNT(*) INTO current_members
  FROM group_memberships WHERE group_id = NEW.group_id;
  IF current_members >= 10 THEN
    RAISE EXCEPTION 'Study groups are limited to 10 members.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS study_group_member_limit_trigger ON group_memberships;
CREATE TRIGGER study_group_member_limit_trigger
BEFORE INSERT ON group_memberships
FOR EACH ROW
EXECUTE FUNCTION enforce_study_group_member_limit();

UPDATE habit_groups
SET invite_code = upper(substr(replace(id::text, '-', ''), 1, 8))
WHERE visibility = 'private' AND invite_code IS NULL;

CREATE TABLE IF NOT EXISTS study_group_presence (
  group_id uuid NOT NULL REFERENCES habit_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS study_group_presence_last_seen_idx
  ON study_group_presence(group_id, last_seen_at DESC);
