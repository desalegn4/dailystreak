-- DailyStreak Community Release 2: interests, notifications and saved posts.
-- Additive migration. Existing accounts, posts, follows, activity and progress are preserved.

CREATE TABLE IF NOT EXISTS community_interests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  category text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (char_length(name) BETWEEN 2 AND 40),
  CHECK (char_length(category) BETWEEN 2 AND 40)
);

CREATE TABLE IF NOT EXISTS user_interests (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  interest_id uuid NOT NULL REFERENCES community_interests(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, interest_id)
);
CREATE INDEX IF NOT EXISTS user_interests_interest_user_idx
  ON user_interests(interest_id, user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN (
    'follow', 'follow_request', 'follow_accepted', 'like', 'comment', 'achievement', 'milestone'
  )),
  entity_type text CHECK (entity_type IN ('profile', 'post', 'follow_request', 'activity')),
  entity_id uuid,
  dedupe_key text NOT NULL UNIQUE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (recipient_id <> actor_id)
);
CREATE INDEX IF NOT EXISTS notifications_inbox_idx
  ON notifications(recipient_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS notifications_unread_idx
  ON notifications(recipient_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS saved_posts (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, post_id)
);
CREATE INDEX IF NOT EXISTS saved_posts_user_created_idx
  ON saved_posts(user_id, created_at DESC, post_id DESC);

INSERT INTO community_interests (name, slug, category) VALUES
  ('Programming', 'programming', 'Technology'),
  ('Web development', 'web-development', 'Technology'),
  ('Artificial intelligence', 'artificial-intelligence', 'Technology'),
  ('Game development', 'game-development', 'Technology'),
  ('UI and UX design', 'ui-ux-design', 'Design'),
  ('Graphic design', 'graphic-design', 'Design'),
  ('Mathematics', 'mathematics', 'Science'),
  ('Science', 'science', 'Science'),
  ('Languages', 'languages', 'Learning'),
  ('Literature', 'literature', 'Learning'),
  ('Reading', 'reading', 'Learning'),
  ('Writing', 'writing', 'Creative'),
  ('Art and illustration', 'art-illustration', 'Creative'),
  ('Animation', 'animation', 'Creative'),
  ('Business', 'business', 'Career'),
  ('Entrepreneurship', 'entrepreneurship', 'Career'),
  ('Productivity', 'productivity', 'Personal growth'),
  ('Fitness', 'fitness', 'Wellbeing'),
  ('Meditation', 'meditation', 'Wellbeing'),
  ('Personal development', 'personal-development', 'Personal growth')
ON CONFLICT (slug) DO NOTHING;

CREATE OR REPLACE FUNCTION notify_community_activity_followers()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  notification_type text;
BEGIN
  IF NEW.activity_type = 'achievement_unlocked' THEN
    notification_type := 'achievement';
  ELSIF NEW.activity_type = 'streak_milestone' THEN
    notification_type := 'milestone';
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO notifications (
    recipient_id, actor_id, type, entity_type, entity_id, dedupe_key, created_at
  )
  SELECT f.follower_id, NEW.user_id, notification_type, 'activity', NEW.id,
    'activity:' || NEW.id::text || ':' || f.follower_id::text, NEW.created_at
  FROM user_follows f
  WHERE f.followed_id = NEW.user_id
    AND f.follower_id <> NEW.user_id
    AND NOT EXISTS (
      SELECT 1 FROM user_blocks b
      WHERE (b.blocker_id = f.follower_id AND b.blocked_id = NEW.user_id)
         OR (b.blocker_id = NEW.user_id AND b.blocked_id = f.follower_id)
    )
  ON CONFLICT (dedupe_key) DO NOTHING;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS community_activity_notifications_trigger ON community_activities;
CREATE TRIGGER community_activity_notifications_trigger
AFTER INSERT ON community_activities
FOR EACH ROW EXECUTE FUNCTION notify_community_activity_followers();
