-- Apply after the study-group migrations and 017, before deploying this branch.
-- Serialize membership inserts on the group row to enforce the ten-member cap.
CREATE OR REPLACE FUNCTION enforce_group_capacity() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM habit_groups WHERE id = NEW.group_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM group_memberships WHERE group_id = NEW.group_id AND user_id = NEW.user_id)
     AND (SELECT count(*) FROM group_memberships WHERE group_id = NEW.group_id) >= 10 THEN
    RAISE EXCEPTION 'This study group is full' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS enforce_group_capacity_insert ON group_memberships;
CREATE TRIGGER enforce_group_capacity_insert BEFORE INSERT ON group_memberships
FOR EACH ROW EXECUTE FUNCTION enforce_group_capacity();

-- Transfer ownership or delete an empty group in the same transaction.
CREATE OR REPLACE FUNCTION leave_study_group(p_group uuid, p_user uuid) RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE
  owner_id uuid;
  next_owner uuid;
BEGIN
  SELECT created_by INTO owner_id FROM habit_groups WHERE id = p_group FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM group_memberships WHERE group_id = p_group AND user_id = p_user) THEN
    RETURN false;
  END IF;
  IF owner_id = p_user THEN
    SELECT user_id INTO next_owner FROM group_memberships
      WHERE group_id = p_group AND user_id <> p_user
      ORDER BY joined_at, user_id LIMIT 1;
    IF next_owner IS NULL THEN
      DELETE FROM habit_groups WHERE id = p_group;
      RETURN true;
    END IF;
    DELETE FROM group_memberships WHERE group_id = p_group AND user_id = p_user;
    UPDATE group_memberships SET role = 'owner' WHERE group_id = p_group AND user_id = next_owner;
    UPDATE habit_groups SET created_by = next_owner WHERE id = p_group;
  ELSE
    DELETE FROM group_memberships WHERE group_id = p_group AND user_id = p_user;
  END IF;
  RETURN true;
END;
$$;
