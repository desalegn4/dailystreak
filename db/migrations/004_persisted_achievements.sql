CREATE TABLE IF NOT EXISTS achievement_awards (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  achievement_key text NOT NULL CHECK (achievement_key IN (
    'first-spark',
    'week-warrior',
    'focus-keeper',
    'bookworm',
    'good-company',
    'thirty-day-legend',
    'perfect-month',
    'trailblazer'
  )),
  awarded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_key)
);

CREATE INDEX IF NOT EXISTS achievement_awards_user_awarded_idx
  ON achievement_awards(user_id, awarded_at DESC);
