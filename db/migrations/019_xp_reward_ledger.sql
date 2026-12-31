-- Apply after 018. Existing lifetime XP is preserved; historical period XP
-- remains available from completed sessions before this migration.
CREATE TABLE IF NOT EXISTS xp_reward_ledger (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  reward_key text NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  awarded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, reward_key)
);
CREATE INDEX IF NOT EXISTS xp_reward_ledger_period_idx ON xp_reward_ledger (awarded_at, user_id);
CREATE TABLE IF NOT EXISTS xp_reward_cutover (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  cutover_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO xp_reward_cutover (singleton) VALUES (true) ON CONFLICT DO NOTHING;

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

  -- The locked progress row serializes awards for this user. Ledger keys
  -- additionally prevent duplicate rewards on retries.
  IF daily_rows > 0 THEN
    INSERT INTO xp_reward_ledger (user_id, reward_key, amount)
    VALUES (target_user_id, 'daily:' || today::text, 25)
    ON CONFLICT (user_id, reward_key) DO NOTHING;
    IF NOT FOUND THEN xp_awarded := xp_awarded - 25; END IF;
  END IF;
  IF challenge_award > 0 THEN
    INSERT INTO xp_reward_ledger (user_id, reward_key, amount)
    VALUES (target_user_id, 'challenge-day:' || target_challenge_id || ':' || today::text, challenge_award)
    ON CONFLICT (user_id, reward_key) DO NOTHING;
    IF NOT FOUND THEN xp_awarded := xp_awarded - challenge_award; END IF;
  END IF;
  IF completion_award > 0 THEN
    INSERT INTO xp_reward_ledger (user_id, reward_key, amount)
    VALUES (target_user_id, 'challenge-complete:' || target_challenge_id, completion_award)
    ON CONFLICT (user_id, reward_key) DO NOTHING;
    IF NOT FOUND THEN xp_awarded := xp_awarded - completion_award; END IF;
  END IF;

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
