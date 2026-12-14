-- Expand challenge lengths from the original preset list to any duration up to one year.
ALTER TABLE challenges
  DROP CONSTRAINT IF EXISTS challenges_duration_days_check;

ALTER TABLE challenges
  ADD CONSTRAINT challenges_duration_days_check
  CHECK (duration_days BETWEEN 7 AND 365);
