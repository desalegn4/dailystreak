-- Apply in Neon before enabling the new notification endpoint.
CREATE TABLE IF NOT EXISTS app_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('group', 'achievement')),
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS app_notifications_user_created_idx
  ON app_notifications(user_id, created_at DESC);
CREATE OR REPLACE FUNCTION notify_group_member_join() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO app_notifications(user_id, kind, message)
  SELECT created_by, 'group', 'A member joined ' || name || '.'
  FROM habit_groups WHERE id = NEW.group_id AND created_by <> NEW.user_id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS group_join_notification ON group_memberships;
CREATE TRIGGER group_join_notification AFTER INSERT ON group_memberships
FOR EACH ROW EXECUTE FUNCTION notify_group_member_join();
CREATE OR REPLACE FUNCTION notify_achievement_award() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO app_notifications(user_id, kind, message)
  VALUES (NEW.user_id, 'achievement', 'Achievement unlocked: ' || replace(NEW.achievement_key, '-', ' ') || '.');
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS achievement_notification ON achievement_awards;
CREATE TRIGGER achievement_notification AFTER INSERT ON achievement_awards
FOR EACH ROW EXECUTE FUNCTION notify_achievement_award();
