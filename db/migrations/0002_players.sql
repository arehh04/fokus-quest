-- 0002_players: anonymous player data. Every player table cascades on player delete (Req 11.4).

CREATE TABLE players (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  settings   jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE play_sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id  uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at   timestamptz
);

CREATE INDEX play_sessions_player_idx ON play_sessions (player_id);

CREATE TABLE game_events (
  id          uuid PRIMARY KEY,
  player_id   uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  session_id  uuid NOT NULL REFERENCES play_sessions (id) ON DELETE CASCADE,
  seq         bigint NOT NULL,
  type        text NOT NULL,
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb,
  client_at   timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, seq)
);

CREATE INDEX game_events_session_idx ON game_events (session_id);

CREATE TABLE level_attempts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id        uuid NOT NULL REFERENCES play_sessions (id) ON DELETE CASCADE,
  player_id         uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  level_id          text NOT NULL REFERENCES levels (id),
  completed_at      timestamptz,
  first_try_correct int NOT NULL DEFAULT 0 CHECK (first_try_correct >= 0),
  total_items       int NOT NULL DEFAULT 0 CHECK (total_items >= 0),
  needed_review     boolean NOT NULL DEFAULT false,
  objective_met     boolean NOT NULL DEFAULT false,
  stars_awarded     int NOT NULL DEFAULT 0 CHECK (stars_awarded BETWEEN 0 AND 3),
  xp_awarded        int NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0)
);

CREATE INDEX level_attempts_player_level_idx ON level_attempts (player_id, level_id);
CREATE INDEX level_attempts_session_idx ON level_attempts (session_id);

CREATE TABLE item_stats (
  player_id         uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  item_id           text NOT NULL REFERENCES content_items (id),
  attempts          int NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  first_try_correct int NOT NULL DEFAULT 0 CHECK (first_try_correct >= 0),
  last_correct      boolean NOT NULL DEFAULT false,
  PRIMARY KEY (player_id, item_id)
);

CREATE TABLE player_level_progress (
  player_id   uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  level_id    text NOT NULL REFERENCES levels (id),
  best_stars  int NOT NULL DEFAULT 0 CHECK (best_stars BETWEEN 0 AND 3),
  completions int NOT NULL DEFAULT 0 CHECK (completions >= 0),
  PRIMARY KEY (player_id, level_id)
);

-- XP is stored as positive ledger entries only (Req 11.2). Total XP = SUM(amount).
CREATE TABLE xp_ledger (
  id         bigserial PRIMARY KEY,
  player_id  uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  attempt_id uuid REFERENCES level_attempts (id) ON DELETE CASCADE,
  amount     int NOT NULL CHECK (amount > 0),
  reason     text NOT NULL
);

CREATE INDEX xp_ledger_player_idx ON xp_ledger (player_id);

CREATE TABLE player_world_reveals (
  player_id   uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  world_id    text NOT NULL REFERENCES worlds (id),
  revealed_at timestamptz NOT NULL DEFAULT now(),
  seen_at     timestamptz,
  PRIMARY KEY (player_id, world_id)
);

CREATE TABLE legacy_imports (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id    uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  payload_hash text NOT NULL UNIQUE,
  status       text NOT NULL,
  result       jsonb NOT NULL DEFAULT '{}'::jsonb
);
