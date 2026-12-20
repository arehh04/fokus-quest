class_name MatchHelpers
extends RefCounted
## Shared helpers for match tests. Not a test file (no test_ prefix).

const FIXTURES := "res://tests/match/fixtures/"


static func load_json(name: String) -> Variant:
	var f := FileAccess.open(FIXTURES + name, FileAccess.READ)
	assert(f != null, "missing fixture " + name)
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	assert(parsed != null, "bad json " + name)
	return parsed


## Board from fixture rows with 3 concept kinds (0..2) and 2 fillers (3, 4); palette is the three concepts.
static func board_from(rows: Array, specials: bool = true, seed_value: int = 7) -> Board:
	return Board.from_rows(rows, 3, [0, 1, 2], seed_value, specials)


static func vec(a: Array) -> Vector2i:
	return Vector2i(int(a[0]), int(a[1]))


## Config for a full w x h board.
static func full_config(w: int, h: int, concept_ids: Array, specials: bool = true, max_kinds: int = 3, seed_value: int = 1) -> BoardConfig:
	var layout: Array = []
	for _r in h:
		layout.append("#".repeat(w))
	return BoardConfig.from_dict({"layout": layout, "maxConceptKinds": max_kinds, "specials": specials, "seed": seed_value}, concept_ids)


## Config with voids and clouds.
static func shaped_config(concept_ids: Array) -> BoardConfig:
	return BoardConfig.from_dict({"layout": ["#.###c#", "#######", "##c####", "#######", "###.###", "#######"], "maxConceptKinds": 3, "specials": true, "seed": 5}, concept_ids)


const CONCEPTS: Array = ["c0", "c1", "c2", "c3"]


## Stable text for one resolution, used by determinism and golden tests.
static func resolution_text(res: Resolution) -> String:
	return JSON.stringify({"valid": res.valid, "reason": res.reason, "answer": res.answer, "score_delta": res.score_delta, "steps": res.steps, "board": res.board.to_json()})
