-- Adds the 'match_board' activity type. The inline CHECK in 0001_catalog.sql has the default name below.
ALTER TABLE levels DROP CONSTRAINT IF EXISTS levels_activity_type_check;
ALTER TABLE levels
  ADD CONSTRAINT levels_activity_type_check
  CHECK (activity_type IN ('quick_tap', 'match_pair', 'sort', 'match_board'));
