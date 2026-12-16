-- DailyStreak Community V1: durable, privacy-aware activity and Kudos.
-- Additive only. Existing posts, comments, likes, users, sessions and progress are preserved.

CREATE TABLE IF NOT EXISTS community_activities (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  activity_type text NOT NULL CHECK (activity_type IN ('focus_session', 'streak_milestone', 'challenge_completed', 'achievement_unlocked')),
  reference_id text NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 0 CHECK (duration_minutes >= 0),
  xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, activity_type, reference_id)
);

CREATE INDEX IF NOT EXISTS community_activities_feed_idx
  ON community_activities(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS community_activities_user_idx
  ON community_activities(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS community_activity_kudos (
  activity_id uuid NOT NULL REFERENCES community_activities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (activity_id, user_id)
);

CREATE INDEX IF NOT EXISTS community_activity_kudos_user_idx
  ON community_activity_kudos(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION log_focus_session_community_activity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    INSERT INTO community_activities (id, user_id, activity_type, reference_id, duration_minutes, xp_awarded, created_at)
    VALUES (gen_random_uuid(), NEW.user_id, 'focus_session', NEW.id::text,
      GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (NEW.ends_at - NEW.started_at)) / 60)::integer),
      NEW.xp_awarded, COALESCE(NEW.completed_at, now()))
    ON CONFLICT (user_id, activity_type, reference_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS focus_session_community_activity_trigger ON focus_sessions;
CREATE TRIGGER focus_session_community_activity_trigger
AFTER UPDATE OF status ON focus_sessions
FOR EACH ROW EXECUTE FUNCTION log_focus_session_community_activity();

CREATE OR REPLACE FUNCTION log_challenge_community_activity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.completed = true AND OLD.completed IS DISTINCT FROM true THEN
    INSERT INTO community_activities (id, user_id, activity_type, reference_id, created_at)
    VALUES (gen_random_uuid(), NEW.user_id, 'challenge_completed', NEW.challenge_id,
      COALESCE((SELECT MAX(created_at) FROM challenge_checkins
        WHERE user_id = NEW.user_id AND challenge_id = NEW.challenge_id), now()))
    ON CONFLICT (user_id, activity_type, reference_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS challenge_community_activity_trigger ON user_challenges;
CREATE TRIGGER challenge_community_activity_trigger
AFTER UPDATE OF completed ON user_challenges
FOR EACH ROW EXECUTE FUNCTION log_challenge_community_activity();

CREATE OR REPLACE FUNCTION log_achievement_community_activity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO community_activities (id, user_id, activity_type, reference_id, created_at)
  VALUES (gen_random_uuid(), NEW.user_id, 'achievement_unlocked', NEW.achievement_key, NEW.awarded_at)
  ON CONFLICT (user_id, activity_type, reference_id) DO NOTHING;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS achievement_community_activity_trigger ON achievement_awards;
CREATE TRIGGER achievement_community_activity_trigger
AFTER INSERT ON achievement_awards
FOR EACH ROW EXECUTE FUNCTION log_achievement_community_activity();

CREATE OR REPLACE FUNCTION log_streak_community_activity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.streak > OLD.streak AND NEW.streak IN (7, 30, 100) THEN
    INSERT INTO community_activities (id, user_id, activity_type, reference_id, created_at)
    VALUES (gen_random_uuid(), NEW.user_id, 'streak_milestone', NEW.streak::text, now())
    ON CONFLICT (user_id, activity_type, reference_id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS streak_community_activity_trigger ON user_progress;
CREATE TRIGGER streak_community_activity_trigger
AFTER UPDATE OF streak ON user_progress
FOR EACH ROW EXECUTE FUNCTION log_streak_community_activity();

-- Backfill genuine historical activity so existing members do not start with an empty feed.
INSERT INTO community_activities (id, user_id, activity_type, reference_id, duration_minutes, xp_awarded, created_at)
SELECT gen_random_uuid(), s.user_id, 'focus_session', s.id::text,
  GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (s.ends_at - s.started_at)) / 60)::integer),
  s.xp_awarded, COALESCE(s.completed_at, s.started_at)
FROM focus_sessions s
WHERE s.status = 'completed'
ON CONFLICT (user_id, activity_type, reference_id) DO NOTHING;

INSERT INTO community_activities (id, user_id, activity_type, reference_id, created_at)
SELECT gen_random_uuid(), uc.user_id, 'challenge_completed', uc.challenge_id,
  COALESCE((SELECT MAX(cc.created_at) FROM challenge_checkins cc
    WHERE cc.user_id = uc.user_id AND cc.challenge_id = uc.challenge_id), now())
FROM user_challenges uc
WHERE uc.completed = true
ON CONFLICT (user_id, activity_type, reference_id) DO NOTHING;

INSERT INTO community_activities (id, user_id, activity_type, reference_id, created_at)
SELECT gen_random_uuid(), aa.user_id, 'achievement_unlocked', aa.achievement_key, aa.awarded_at
FROM achievement_awards aa
ON CONFLICT (user_id, activity_type, reference_id) DO NOTHING;
