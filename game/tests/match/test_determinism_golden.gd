extends GutTest
## AC-7 and AC-35: same inputs give the same boards and step lists; committed golden files match.


func _golden() -> Dictionary:
	var f := FileAccess.open(GoldenCases.GOLDEN_PATH, FileAccess.READ)
	assert_not_null(f, "goldens.json is committed")
	return JSON.parse_string(f.get_as_text())


func test_two_runs_in_one_process_are_identical() -> void:
	var first := GoldenCases.build()
	var second := GoldenCases.build()
	assert_eq(first.keys(), second.keys())
	for k in first:
		assert_eq(first[k], second[k], k)


func test_golden_files_match() -> void:
	var built := GoldenCases.build()
	var golden := _golden()
	assert_eq(built.keys().size(), golden.keys().size(), "same number of golden entries")
	for k in built:
		assert_true(golden.has(k), "golden has " + k)
		if golden.has(k):
			assert_eq(built[k], golden[k], "golden " + k)


func test_swap_a_b_equals_swap_b_a() -> void:
	for case in MatchHelpers.load_json("answer_cases.json"):
		var board := MatchHelpers.board_from(case["rows"], case["specials"])
		var ab := Resolver.resolve(board, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), int(case["target"]))
		var ba := Resolver.resolve(board, MatchHelpers.vec(case["b"]), MatchHelpers.vec(case["a"]), int(case["target"]))
		assert_eq(MatchHelpers.resolution_text(ab), MatchHelpers.resolution_text(ba), case["name"])


func test_hint_between_moves_does_not_change_the_stream() -> void:
	var cfg := MatchHelpers.full_config(7, 7, MatchHelpers.CONCEPTS)
	for s in 20:
		var plain := ClueController.start(cfg, MatchHelpers.CONCEPTS, ["c0", "c1", "c2"], 3, s)
		var hinted := ClueController.start(cfg, MatchHelpers.CONCEPTS, ["c0", "c1", "c2"], 3, s)
		for _turn in 3:
			if plain.index >= plain.clue_ids.size():
				break
			var m: Variant = HintFinder.first_target_move(plain.board, plain.target_kind())
			var res_plain := Resolver.resolve(plain.board, m["a"], m["b"], plain.target_kind())
			var out_plain := plain.apply(res_plain)
			HintFinder.find_moves(hinted.board)
			HintFinder.has_move(hinted.board)
			var m2: Variant = HintFinder.first_target_move(hinted.board, hinted.target_kind())
			var res_hinted := Resolver.resolve(hinted.board, m2["a"], m2["b"], hinted.target_kind())
			var out_hinted := hinted.apply(res_hinted)
			assert_eq(MatchHelpers.resolution_text(res_plain), MatchHelpers.resolution_text(res_hinted), "seed %d" % s)
			assert_eq(JSON.stringify(out_plain.steps), JSON.stringify(out_hinted.steps))
			assert_eq(plain.board.to_json(), hinted.board.to_json())


func test_two_groups_in_one_wave_are_ordered_by_first_cell() -> void:
	for case in MatchHelpers.load_json("answer_cases.json"):
		if case["name"] != "two_wrong_groups_tie_goes_to_earliest":
			continue
		var res := Resolver.resolve(MatchHelpers.board_from(case["rows"]), MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), 2)
		var clears: Array = res.steps.filter(func(s): return s["t"] == "clear" and s["wave"] == 1)
		assert_eq(clears[0]["cells"][0] < clears[1]["cells"][0], true)
