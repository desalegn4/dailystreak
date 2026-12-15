INSERT INTO challenges (
  id, created_by, title, category, detail, duration_days, reward_xp, color, icon
)
VALUES
  ('starter-deep-work-7', NULL, '7-Day Deep Work Sprint', 'Wellness', 'Build a daily block of distraction-free focus.', 7, 175, 'lime', '⌘'),
  ('starter-morning-7', NULL, 'Morning Momentum', 'Wellness', 'Start each day with one intentional habit.', 7, 140, 'gold', '☀'),
  ('starter-reading-30', NULL, 'Daily Reading Habit', 'Reading', 'Make a little room for reading every day.', 30, 600, 'purple', '▤'),
  ('starter-movement-30', NULL, 'Everyday Movement', 'Fitness', 'Give your body a little movement each day.', 30, 600, 'coral', '↗'),
  ('starter-mindful-7', NULL, 'Mindful Minutes', 'Meditation', 'Create a quiet moment to reset and breathe.', 7, 140, 'gold', '☼'),
  ('starter-build-30', NULL, 'Build Something Daily', 'Coding', 'Make one small step on a project each day.', 30, 600, 'lime', '⌘')
ON CONFLICT (id) DO NOTHING;
