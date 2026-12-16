-- Profile details and lifetime milestones. Additive only: existing user progress is untouched.
ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS profile_bio text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS profile_visibility text NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS avatar_url text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'app_users_profile_bio_length_check'
  ) THEN
    ALTER TABLE app_users
      ADD CONSTRAINT app_users_profile_bio_length_check
      CHECK (char_length(profile_bio) <= 160);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'app_users_profile_visibility_check'
  ) THEN
    ALTER TABLE app_users
      ADD CONSTRAINT app_users_profile_visibility_check
      CHECK (profile_visibility IN ('private', 'public'));
  END IF;
END $$;

ALTER TABLE achievement_awards
  DROP CONSTRAINT IF EXISTS achievement_awards_achievement_key_check;

ALTER TABLE achievement_awards
  ADD CONSTRAINT achievement_awards_achievement_key_check
  CHECK (achievement_key IN (
    'first-spark',
    'week-warrior',
    'focus-keeper',
    'bookworm',
    'good-company',
    'thirty-day-legend',
    'perfect-month',
    'trailblazer',
    'first-session',
    'first-challenge',
    'century',
    'xp-hunter'
  ));

CREATE INDEX IF NOT EXISTS focus_sessions_user_completed_idx
  ON focus_sessions(user_id, completed_at DESC)
  WHERE status = 'completed';
