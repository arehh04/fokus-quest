class_name GoldenCases
extends RefCounted
## Builds the AC-35 golden outputs. Used by test_golden.gd and by update_goldens.gd.

const GOLDEN_PATH := "res://tests/match/golden/goldens.json"


static func build() -> Dictionary:
	var out: Dictionary = {}
	# Initial generation: plain board, shaped board with voids and clouds, two seeds each.
	for seed_value in [11, 4242]:
		var cfg := MatchHelpers.full_config(7, 7, MatchHelpers.CONCEPTS)
		var b := Generator.generate(cfg, PackedInt32Array([0, 1, 2]), seed_value, 1)
		out["generate_7x7_seed_%d" % seed_value] = b.to_json()
		var shaped := MatchHelpers.shaped_config(MatchHelpers.CONCEPTS)
		var s := Generator.generate(shaped, PackedInt32Array([1, 2, 3]), seed_value, 2)
		out["generate_shaped_seed_%d" % seed_value] = s.to_json()
	# Swap normalisation, group ordering, cascade: from answer_cases.json (swap(a, b) and swap(b, a) are compared in the test).
	for case in MatchHelpers.load_json("answer_cases.json"):
		var board := MatchHelpers.board_from(case["rows"], case["specials"])
		var res := Resolver.resolve(board, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), int(case["target"]))
		out["resolve_" + case["name"]] = MatchHelpers.resolution_text(res)
	# Special creation: horizontal 4, vertical 4 and a 5-run.
	for sc in _special_cases():
		var board2 := MatchHelpers.board_from(sc["rows"], true, 3)
		var r2 := Resolver.resolve(board2, MatchHelpers.vec(sc["a"]), MatchHelpers.vec(sc["b"]), 0)
		out["special_" + sc["name"]] = MatchHelpers.resolution_text(r2)
	# Gravity with a void and a cloud in the middle of columns; refill draw order comes from the spawn step.
	var gb := MatchHelpers.board_from([
		"1 2 3 4 1",
		"2 . 4 1 2",
		"3 2* 1 2 3",
		"4 1 2 3 4",
		"1 2 3 4 1",
	], true, 21)
	for i in [0, 2, 7, 13, 17]:
		gb.cells[i] = Board.EMPTY
	var moves := Gravity.apply(gb)
	var tiles := Refill.fill(gb, gb.rng)
	out["gravity_refill_void_cloud"] = JSON.stringify({"moves": moves, "tiles": tiles, "board": gb.to_json()})
	# Reshuffle: a board with only two target tiles gets target tiles added, then shuffled.
	var rb := MatchHelpers.board_from([
		"3 4 3 4 3",
		"4 3 4 3 4",
		"3 4 0 4 3",
		"4 3 4 3 4",
		"3 4 0 4 3",
	], true, 99)
	var rsteps := Reshuffle.fix(rb, rb.rng, 0)
	out["reshuffle_target_conversion"] = JSON.stringify({"steps": rsteps, "board": rb.to_json()})
	# Target-move selection and hints.
	var hb := MatchHelpers.board_from(MatchHelpers.load_json("answer_cases.json")[2]["rows"], true, 5)
	var first: Variant = HintFinder.first_target_move(hb, 0)
	out["first_target_move"] = JSON.stringify(first)
	out["find_moves_count"] = str(HintFinder.find_moves(hb).size())
	return out


static func _special_cases() -> Array:
	var base: Array = []
	for r in 5:
		var row: Array = []
		for c in 7:
			row.append(str((c + 2 * r) % 5))
		base.append(row)
	var cases: Array = []
	# Horizontal four: 2 2 [x] 2 in row 2 after swapping (2,2) with (2,3).
	var h4 := _copy(base)
	h4[2][0] = "2"
	h4[2][1] = "2"
	h4[2][2] = "4"
	h4[2][3] = "2"
	h4[3][2] = "2"
	cases.append({"name": "h4", "rows": _join(h4), "a": [2, 2], "b": [2, 3]})
	# Vertical four: column 0 rows 0..3 = 1 1 [x] 1.
	var v4 := _copy(base)
	v4[0][0] = "1"
	v4[1][0] = "1"
	v4[2][0] = "4"
	v4[3][0] = "1"
	v4[2][1] = "1"
	cases.append({"name": "v4", "rows": _join(v4), "a": [0, 2], "b": [1, 2]})
	# Five in a row: 0 0 [x] 0 0 in row 2.
	var h5 := _copy(base)
	h5[2][0] = "0"
	h5[2][1] = "0"
	h5[2][2] = "4"
	h5[2][3] = "0"
	h5[2][4] = "0"
	h5[3][2] = "0"
	cases.append({"name": "h5", "rows": _join(h5), "a": [2, 2], "b": [2, 3]})
	# Tie: swapping (2,4) with (2,5) forms a horizontal 4 of kind 2 containing a and a vertical 4 of kind 1 containing b.
	var tie := _copy(base)
	for c in [1, 2, 3, 5]:
		tie[2][c] = "2"
	tie[2][4] = "1"
	for r in [0, 1, 3]:
		tie[r][5] = "1"
	cases.append({"name": "tie", "rows": _join(tie), "a": [4, 2], "b": [5, 2]})
	return cases


static func _copy(g: Array) -> Array:
	var out: Array = []
	for row in g:
		out.append(row.duplicate())
	return out


static func _join(g: Array) -> Array:
	var out: Array = []
	for row in g:
		out.append(" ".join(row))
	return out
