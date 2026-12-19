-- 0003_ai: AI traceability and session reports. Stores input hashes, never raw input.

CREATE TABLE ai_decisions (
  id         bigserial PRIMARY KEY,
  player_id  uuid NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  session_id uuid REFERENCES play_sessions (id) ON DELETE SET NULL,
  task       text NOT NULL CHECK (task IN ('companion', 'quest_plan', 'report')),
  input_hash text NOT NULL,
  output     jsonb,
  source     text NOT NULL CHECK (source IN ('llm', 'fallback')),
  model      text,
  latency_ms int CHECK (latency_ms IS NULL OR latency_ms >= 0),
  reason     text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ai_decisions_player_created_idx ON ai_decisions (player_id, created_at);

CREATE TABLE session_reports (
  session_id   uuid PRIMARY KEY REFERENCES play_sessions (id) ON DELETE CASCADE,
  report_token text NOT NULL UNIQUE,
  facts        jsonb NOT NULL,
  intro        text NOT NULL,
  source       text NOT NULL CHECK (source IN ('llm', 'template')),
  created_at   timestamptz NOT NULL DEFAULT now()
);
