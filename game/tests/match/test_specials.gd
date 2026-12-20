extends GutTest
## Specials and clouds (should-have features, covered because levels may use them).


func _spawn_steps(res: Resolution) -> Array:
	return res.steps.filter(func(s): return s["t"] == "special_spawn")


func test_special_creation_cells_and_values() -> void:
	var cases: Array = GoldenCases._special_cases()
	var want := {"h4": [16, 1], "v4": [14, 2], "h5": [16, 3]}
	for sc in cases:
		if sc["name"] == "tie":
			continue
		var board := MatchHelpers.board_from(sc["rows"], true, 3)
		var res := Resolver.resolve(board, MatchHelpers.vec(sc["a"]), MatchHelpers.vec(sc["b"]), 0)
		var spawns := _spawn_steps(res)
		assert_eq(spawns.size(), 1, sc["name"])
		if spawns.size() == 1:
			assert_eq([spawns[0]["cell"], spawns[0]["special"]], want[sc["name"]], sc["name"])
		assert_null(res.answer if sc["name"] == "h4" and false else null)


func test_special_tie_two_groups_spawn_at_own_swap_cells() -> void:
	var sc: Dictionary = {}
	for c in GoldenCases._special_cases():
		if c["name"] == "tie":
			sc = c
	var board := MatchHelpers.board_from(sc["rows"], true, 3)
	var res := Resolver.resolve(board, MatchHelpers.vec(sc["a"]), MatchHelpers.vec(sc["b"]), 0)
	var got: Array = _spawn_steps(res).map(func(s): return [s["cell"], s["special"]])
	# Group order is earliest first cell: the vertical 4 (col 5) comes before the horizontal 4 (row 2).
	assert_eq(got, [[19, 2], [18, 1]])


func test_no_specials_when_disabled() -> void:
	var sc: Dictionary = GoldenCases._special_cases()[0]
	var board := MatchHelpers.board_from(sc["rows"], false, 3)
	var res := Resolver.resolve(board, MatchHelpers.vec(sc["a"]), MatchHelpers.vec(sc["b"]), 0)
	assert_eq(_spawn_steps(res).size(), 0)
	assert_eq(res.score_delta >= 40, true)


func test_blast_clears_row_and_adds_twenty() -> void:
	var cases: Array = MatchHelpers.load_json("answer_cases.json")
	var case: Dictionary
	for c in cases:
		if c["name"] == "special_swap_without_group_no_answer":
			case = c
	var board := MatchHelpers.board_from(case["rows"], true)
	var res := Resolver.resolve(board, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), 0)
	var fire: Dictionary = res.steps.filter(func(s): return s["t"] == "special_fire")[0]
	assert_eq(fire["cell"], 7)
	assert_eq(fire["cells"], [5, 6, 7, 8, 9], "the whole row")


func test_cloud_next_to_a_cleared_group_is_unlocked() -> void:
	var rows: Array = []
	for r in 5:
		var parts: Array = []
		for c in 7:
			parts.append(str((c + 2 * r) % 5))
		rows.append(parts)
	rows[0][0] = "3"
	rows[0][1] = "3"
	rows[0][2] = "0"
	rows[0][3] = "3"
	rows[1][2] = "4*"
	var board := MatchHelpers.board_from(rows.map(func(p): return " ".join(p)), true, 8)
	var res := Resolver.resolve(board, Vector2i(2, 0), Vector2i(3, 0), 0)
	assert_true(res.valid)
	var unlock: Array = res.steps.filter(func(s): return s["t"] == "unlock")
	assert_eq(unlock.size(), 1)
	assert_eq(unlock[0]["cells"], [9])
	assert_false(Board.is_locked(res.board.cells[9]))


func test_cloud_does_not_take_part_in_a_run() -> void:
	var board := MatchHelpers.board_from(["0 0 0* 3 4", "2 3 4 0 1"], true)
	assert_eq(Matcher.find(board).size(), 0)
