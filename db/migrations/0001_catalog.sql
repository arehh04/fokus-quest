-- 0001_catalog: seeded, read-only content catalog (design: Data Models).
-- No Arabic script is allowed in any content item (the Arabic is never authored by this system).

CREATE TABLE catalog_versions (
  version      int PRIMARY KEY,
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE journeys (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  subtitle   text NOT NULL DEFAULT '',
  sort_order int  NOT NULL
);

CREATE TABLE content_sources (
  id           text PRIMARY KEY,
  label        text NOT NULL,
  citation     text,
  verification text NOT NULL DEFAULT 'unverified'
    CHECK (verification IN ('unverified', 'verified'))
);

CREATE TABLE worlds (
  id                   text PRIMARY KEY,
  journey_id           text NOT NULL REFERENCES journeys (id),
  name                 text NOT NULL,
  topics               text NOT NULL DEFAULT '',
  availability         text NOT NULL
    CHECK (availability IN ('playable', 'preview', 'hidden')),
  revealed_by_level_id text, -- foreign key added below, after levels exists
  icon                 text NOT NULL DEFAULT '',
  palette              jsonb NOT NULL DEFAULT '{}'::jsonb,
  map_x                numeric,
  map_y                numeric
);

CREATE TABLE levels (
  id             text PRIMARY KEY,
  world_id       text NOT NULL REFERENCES worlds (id),
  sort_order     int  NOT NULL,
  title          text NOT NULL,
  objective_text text NOT NULL DEFAULT '',
  activity_type  text NOT NULL
    CHECK (activity_type IN ('quick_tap', 'match_pair', 'sort')),
  min_items      int  NOT NULL CHECK (min_items > 0),
  max_items      int  NOT NULL,
  no_review_star boolean NOT NULL DEFAULT false,
  objective_rule jsonb NOT NULL DEFAULT '{}'::jsonb,
  CHECK (max_items >= min_items)
);

ALTER TABLE worlds
  ADD CONSTRAINT worlds_revealed_by_level_fk
  FOREIGN KEY (revealed_by_level_id) REFERENCES levels (id);

CREATE INDEX levels_world_idx ON levels (world_id, sort_order);

CREATE TABLE content_items (
  id            text PRIMARY KEY,
  title         text NOT NULL,
  prompt        text NOT NULL,
  meaning       text NOT NULL,
  hint          text,
  group_key     text,
  source_id     text NOT NULL REFERENCES content_sources (id),
  review_status text NOT NULL
    CHECK (review_status IN ('pending_review', 'reviewed', 'rejected')),
  -- Postgres regular expressions (ARE) understand \uXXXX; the backslash reaches the regex engine
  -- unchanged because standard_conforming_strings is on. concat_ws skips NULL hint.
  CONSTRAINT content_items_no_arabic
    CHECK (concat_ws(' ', title, prompt, meaning, hint) !~ '[\u0600-\u06FF]')
);

CREATE TABLE level_items (
  level_id text NOT NULL REFERENCES levels (id),
  item_id  text NOT NULL REFERENCES content_items (id),
  role     text NOT NULL CHECK (role IN ('discover', 'play')),
  position int  NOT NULL,
  PRIMARY KEY (level_id, item_id, role)
);

CREATE INDEX level_items_item_idx ON level_items (item_id);

CREATE TABLE companion_lines (
  key           text NOT NULL,
  locale        text NOT NULL,
  text          text NOT NULL,
  mood          text NOT NULL CHECK (mood IN ('cheer', 'calm', 'proud', 'gentle')),
  review_status text NOT NULL
    CHECK (review_status IN ('pending_review', 'reviewed', 'rejected')),
  PRIMARY KEY (key, locale),
  CONSTRAINT companion_lines_no_arabic CHECK (text !~ '[\u0600-\u06FF]')
);
