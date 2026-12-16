CREATE TABLE IF NOT EXISTS login_activity (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  activity_date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, activity_date)
);
