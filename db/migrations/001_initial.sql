CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 50),
  username text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_sessions_user_id_idx ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS auth_sessions_expires_at_idx ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id uuid PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  total_xp integer NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  streak integer NOT NULL DEFAULT 0 CHECK (streak >= 0),
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= streak),
  last_checkin_on date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS challenges (
  id text PRIMARY KEY,
  created_by uuid REFERENCES app_users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 48),
  category text NOT NULL CHECK (category IN ('Coding', 'Reading', 'Fitness', 'Meditation', 'Wellness')),
  detail text NOT NULL CHECK (char_length(detail) <= 100),
  duration_days smallint NOT NULL CHECK (duration_days IN (7, 14, 21, 30)),
  reward_xp integer NOT NULL CHECK (reward_xp > 0),
  color text NOT NULL DEFAULT 'lime',
  icon text NOT NULL DEFAULT '✦',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS challenges_created_by_idx ON challenges(created_by);

INSERT INTO challenges (id, title, category, detail, duration_days, reward_xp, color, icon)
VALUES
  ('code', 'The Daily Builder', 'Coding', 'Ship a little something every day.', 21, 420, 'lime', '⌘'),
  ('read', 'Read, then rise', 'Reading', 'Give your mind 20 quiet minutes.', 14, 280, 'purple', '▤'),
  ('move', 'Move with meaning', 'Fitness', 'Move your body for at least 30 min.', 30, 600, 'orange', '↗'),
  ('breathe', 'Find your still', 'Meditation', 'Make room for a mindful moment.', 7, 140, 'coral', '✳'),
  ('wellness', 'Little acts of care', 'Wellness', 'One kind thing for yourself, daily.', 14, 280, 'gold', '♡')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS user_challenges (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  challenge_id text NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  progress smallint NOT NULL DEFAULT 0 CHECK (progress >= 0),
  joined boolean NOT NULL DEFAULT true,
  completed boolean NOT NULL DEFAULT false,
  last_checkin_on date,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, challenge_id)
);

CREATE TABLE IF NOT EXISTS daily_checkins (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  checkin_date date NOT NULL DEFAULT current_date,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, checkin_date)
);

CREATE TABLE IF NOT EXISTS challenge_checkins (
  user_id uuid NOT NULL,
  challenge_id text NOT NULL,
  checkin_date date NOT NULL DEFAULT current_date,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 180),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, challenge_id, checkin_date),
  FOREIGN KEY (user_id, challenge_id) REFERENCES user_challenges(user_id, challenge_id) ON DELETE CASCADE
);

CREATE OR REPLACE FUNCTION record_daily_checkin(
  target_user_id uuid,
  target_challenge_id text DEFAULT NULL,
  proof_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  today date := current_date;
  account_progress user_progress%ROWTYPE;
  challenge_record challenges%ROWTYPE;
  challenge_progress user_challenges%ROWTYPE;
  daily_rows integer := 0;
  next_streak integer;
  xp_awarded integer := 0;
  challenge_award integer := 0;
  completion_award integer := 0;
  completed_now boolean := false;
BEGIN
  SELECT * INTO account_progress
  FROM user_progress
  WHERE user_id = target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'user_progress_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF target_challenge_id IS NOT NULL THEN
    SELECT * INTO challenge_record
    FROM challenges
    WHERE id = target_challenge_id
      AND (created_by IS NULL OR created_by = target_user_id);

    IF NOT FOUND THEN
      RAISE EXCEPTION 'challenge_not_found' USING ERRCODE = 'P0002';
    END IF;

    SELECT * INTO challenge_progress
    FROM user_challenges
    WHERE user_id = target_user_id
      AND challenge_id = target_challenge_id
      AND joined
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'challenge_not_joined' USING ERRCODE = 'P0002';
    END IF;

    IF challenge_progress.last_checkin_on IS DISTINCT FROM today
      AND NOT challenge_progress.completed THEN
      challenge_progress.progress := LEAST(
        challenge_record.duration_days,
        challenge_progress.progress + 1
      );
      completed_now := challenge_progress.progress >= challenge_record.duration_days;
      challenge_progress.completed := completed_now;
      challenge_progress.last_checkin_on := today;
      challenge_award := 15;

      IF completed_now THEN
        completion_award := challenge_record.reward_xp;
      END IF;

      UPDATE user_challenges
      SET progress = challenge_progress.progress,
          completed = challenge_progress.completed,
          last_checkin_on = today
      WHERE user_id = target_user_id
        AND challenge_id = target_challenge_id;

      INSERT INTO challenge_checkins (user_id, challenge_id, checkin_date, note)
      VALUES (target_user_id, target_challenge_id, today, COALESCE(proof_note, ''))
      ON CONFLICT (user_id, challenge_id, checkin_date) DO NOTHING;
    END IF;
  END IF;

  INSERT INTO daily_checkins (user_id, checkin_date, note)
  VALUES (target_user_id, today, COALESCE(proof_note, ''))
  ON CONFLICT (user_id, checkin_date) DO NOTHING;
  GET DIAGNOSTICS daily_rows = ROW_COUNT;

  next_streak := account_progress.streak;
  IF daily_rows > 0 THEN
    xp_awarded := xp_awarded + 25;
    IF account_progress.last_checkin_on = today - 1 THEN
      next_streak := account_progress.streak + 1;
    ELSIF account_progress.last_checkin_on IS DISTINCT FROM today THEN
      next_streak := 1;
    END IF;
  END IF;
  xp_awarded := xp_awarded + challenge_award + completion_award;

  UPDATE user_progress
  SET total_xp = total_xp + xp_awarded,
      streak = next_streak,
      best_streak = GREATEST(best_streak, next_streak),
      last_checkin_on = CASE WHEN daily_rows > 0 THEN today ELSE last_checkin_on END,
      updated_at = now()
  WHERE user_id = target_user_id
  RETURNING * INTO account_progress;

  IF target_challenge_id IS NOT NULL THEN
    SELECT * INTO challenge_progress
    FROM user_challenges
    WHERE user_id = target_user_id
      AND challenge_id = target_challenge_id;
  END IF;

  RETURN jsonb_build_object(
    'xpAwarded', xp_awarded,
    'xp', account_progress.total_xp,
    'level', FLOOR(account_progress.total_xp / 250.0)::integer + 1,
    'streak', account_progress.streak,
    'bestStreak', account_progress.best_streak,
    'checkedInToday', account_progress.last_checkin_on = today,
    'dailyCheckinAdded', daily_rows > 0,
    'challengeId', target_challenge_id,
    'challengeProgress', CASE WHEN target_challenge_id IS NULL THEN NULL ELSE challenge_progress.progress END,
    'challengeCompleted', CASE WHEN target_challenge_id IS NULL THEN false ELSE challenge_progress.completed END,
    'challengeCompletedNow', completed_now
  );
END;
$$;
