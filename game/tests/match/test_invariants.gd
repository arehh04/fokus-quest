extends GutTest
## AC-6 and AC-11: invariants I1 (no run), I2 (a move), I3 (a target move) over 1,000 seeds, plus reshuffle behaviour.

const SEEDS := 1000


func _configs() -> Array:
	return [MatchHelpers.full_config(7, 7, MatchHelpers.CONCEPTS), MatchHelpers.shaped_config(MatchHelpers.CONCEPTS), MatchHelpers.full_config(5, 5, MatchHelpers.CONCEPTS, true, 2)]


func test_generated_boards_hold_i1_i2_i3_for_1000_seeds() -> void:
	var bad: int = 0
	for cfg in _configs():
		var palette := PackedInt32Array([0, 1, 2]) if cfg.max_concept_kinds == 3 else PackedInt32Array([1, 2])
		for s in SEEDS:
			var target: int = palette[s % palette.size()]
			var b := Generator.generate(cfg, palette, s, target)
			if not Matcher.find(b).is_empty() or not HintFinder.has_move(b) or not HintFinder.has_target_move(b, target):
				bad += 1
	assert_eq(bad, 0)


func test_play_through_keeps_invariants_for_1000_seeds() -> void:
	var cfg := MatchHelpers.full_config(7, 7, MatchHelpers.CONCEPTS)
	var ids: Array = ["c0", "c1", "c2", "c3"]
	var bad: int = 0
	var correct_total: int = 0
	for s in SEEDS:
		var cc := ClueController.start(cfg, ids, ["c0", "c1", "c2"], 3, s)
		var pick := Mulberry32.new(s)
		for _turn in 3:
			if cc.index >= cc.clue_ids.size():
				break
			var moves: Array = HintFinder.find_moves(cc.board)
			if moves.is_empty():
				bad += 1
				break
			var m: Dictionary = moves[pick.next_int(moves.size())]
			var res := Resolver.resolve(cc.board, m["a"], m["b"], cc.target_kind())
			var out := cc.apply(res)
			if out.answer != null and out.answer["correct"]:
				correct_total += 1
			if out.finished:
				continue
			var t: int = cc.target_kind()
			if not Matcher.find(cc.board).is_empty() or not HintFinder.has_move(cc.board) or not HintFinder.has_target_move(cc.board, t):
				bad += 1
	assert_eq(bad, 0)
	assert_gt(correct_total, 0, "some random moves hit the target")


func test_wrong_try_that_leaves_fewer_than_three_target_tiles_still_has_a_target_move() -> void:
	var rows: Array = []
	for r in 5:
		var parts: Array = []
		for c in 5:
			parts.append(str((c + 2 * r) % 4 + 1))
		rows.append(parts)
	rows[0][0] = "0"
	rows[4][4] = "0"
	var lines: Array = rows.map(func(p): return " ".join(p))
	var board := MatchHelpers.board_from(lines, true, 12)
	assert_true(Matcher.find(board).is_empty())
	assert_false(HintFinder.has_target_move(board, 0))
	var cc := ClueController.start(MatchHelpers.full_config(5, 5, MatchHelpers.CONCEPTS), ["c0", "c1", "c2"], ["c0", "c1"], 3, 1)
	cc.board = board
	var res := Resolution.new()
	res.valid = true
	res.board = board
	res.answer = {"correct": false, "concept_kind": 1}
	var out := cc.apply(res)
	assert_false(out.answer["correct"])
	assert_eq(out.answer["chosen_item_id"], "c1")
	assert_eq(cc.index, 0, "the clue stays after a wrong try")
	assert_true(out.steps.any(func(s): return s["t"] == "retheme"), "target tiles were added")
	assert_true(HintFinder.has_target_move(cc.board, 0))
	assert_true(Matcher.find(cc.board).is_empty())


func test_reshuffle_is_deterministic() -> void:
	var rows: Array = ["3 4 3 4 3", "4 3 4 3 4", "3 4 0 4 3", "4 3 4 3 4", "3 4 0 4 3"]
	var a := MatchHelpers.board_from(rows, true, 99)
	var b := MatchHelpers.board_from(rows, true, 99)
	var sa := Reshuffle.fix(a, a.rng, 0)
	var sb := Reshuffle.fix(b, b.rng, 0)
	assert_eq(JSON.stringify(sa), JSON.stringify(sb))
	assert_eq(a.to_json(), b.to_json())
	assert_true(Reshuffle.invariants_ok(a, 0))


func test_reshuffle_does_nothing_when_invariants_hold() -> void:
	var b := Generator.generate(MatchHelpers.full_config(7, 7, MatchHelpers.CONCEPTS), PackedInt32Array([0, 1, 2]), 3, 0)
	var state_before: int = b.rng.state
	assert_eq(Reshuffle.fix(b, b.rng, 0), [])
	assert_eq(b.rng.state, state_before)


func test_constructive_fallback_satisfies_invariants_and_draws_nothing() -> void:
	for cfg in _configs():
		var b := Generator.generate(cfg, PackedInt32Array([0, 1, 2]), 8, 0)
		var state_before: int = b.rng.state
		Reshuffle._constructive(b, 0)
		assert_eq(b.rng.state, state_before)
		assert_true(Reshuffle.invariants_ok(b, 0))
		Reshuffle._constructive(b, -1)
		assert_true(Reshuffle.invariants_ok(b, -1))


func test_hint_finder_agrees_with_swap_validator() -> void:
	var cfg := MatchHelpers.shaped_config(MatchHelpers.CONCEPTS)
	for s in 30:
		var b := Generator.generate(cfg, PackedInt32Array([0, 1, 2]), s, 1)
		var from_hints: Array = HintFinder.find_moves(b).map(func(m): return [m["a"], m["b"]])
		var from_validator: Array = []
		for i in b.cells.size():
			for j in [i + 1, i + b.cols]:
				if j >= b.cells.size() or (j == i + 1 and b.col_of(i) == b.cols - 1):
					continue
				if SwapValidator.validate(b, b.cell_vec(i), b.cell_vec(j))["valid"]:
					from_validator.append([b.cell_vec(i), b.cell_vec(j)])
		assert_eq(from_hints, from_validator, "seed %d" % s)
