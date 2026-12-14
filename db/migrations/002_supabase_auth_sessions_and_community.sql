ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS auth_provider_id uuid UNIQUE;

ALTER TABLE app_users
  DROP COLUMN IF EXISTS password_salt,
  DROP COLUMN IF EXISTS password_hash;

DROP TABLE IF EXISTS auth_sessions;

CREATE TABLE IF NOT EXISTS focus_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  challenge_id text NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  completed_at timestamptz,
  celebration_dismissed_at timestamptz,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  photo_path text,
  completion_result jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS focus_sessions_one_active_per_user_idx
  ON focus_sessions(user_id)
  WHERE status = 'active';
ALTER TABLE focus_sessions
  ADD COLUMN IF NOT EXISTS celebration_dismissed_at timestamptz;
CREATE INDEX IF NOT EXISTS focus_sessions_active_ends_at_idx
  ON focus_sessions(ends_at)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS community_posts (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  session_id uuid UNIQUE REFERENCES focus_sessions(id) ON DELETE SET NULL,
  challenge_id text,
  challenge_title text NOT NULL DEFAULT '',
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 220),
  photo_url text,
  likes integer NOT NULL DEFAULT 0 CHECK (likes >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_posts_created_at_idx ON community_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS community_posts_user_id_idx ON community_posts(user_id);

CREATE TABLE IF NOT EXISTS post_comments (
  id uuid PRIMARY KEY,
  post_id uuid NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS post_comments_post_id_idx ON post_comments(post_id, created_at);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id uuid NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE OR REPLACE FUNCTION complete_focus_session(
  target_session_id uuid,
  target_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  focus_record focus_sessions%ROWTYPE;
  completion jsonb;
BEGIN
  SELECT * INTO focus_record
  FROM focus_sessions
  WHERE id = target_session_id AND user_id = target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'focus_session_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF focus_record.status = 'completed' THEN
    RETURN focus_record.completion_result;
  END IF;

  IF focus_record.status <> 'active' THEN
    RAISE EXCEPTION 'focus_session_not_active' USING ERRCODE = 'P0002';
  END IF;

  IF focus_record.ends_at > now() THEN
    RAISE EXCEPTION 'focus_session_not_finished' USING ERRCODE = '55000';
  END IF;

  completion := record_daily_checkin(target_user_id, focus_record.challenge_id, '');

  UPDATE focus_sessions
  SET status = 'completed',
      completed_at = now(),
      xp_awarded = COALESCE((completion->>'xpAwarded')::integer, 0),
      completion_result = completion
  WHERE id = target_session_id;

  RETURN completion;
END;
$$;
