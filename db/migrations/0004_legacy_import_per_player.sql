-- 0004: a legacy payload hash is unique per player, not globally. Two players can hold identical
-- progress (for example an empty one) and each must be able to import it once (Req 14.3).

ALTER TABLE legacy_imports DROP CONSTRAINT legacy_imports_payload_hash_key;
ALTER TABLE legacy_imports ADD CONSTRAINT legacy_imports_player_hash_key UNIQUE (player_id, payload_hash);
