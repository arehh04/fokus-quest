extends GutTest
## AC-10: gravity, refill, segments, clouds, voids.


func _gravity_board() -> Board:
	var b := MatchHelpers.board_from([
		"1 2 3",
		"4 . 0",
		"2 1 4*",
		"0 2 1",
	], true, 17)
	for i in [9, 7, 10, 11]:
		b.cells[i] = Board.EMPTY
	return b


func test_gravity_moves_and_segments() -> void:
	var b := _gravity_board()
	var moves := Gravity.apply(b)
	assert_eq(moves, [{"from": 6, "to": 9}, {"from": 3, "to": 6}, {"from": 0, "to": 3}])
	assert_eq(b.cells[0], Board.EMPTY)
	assert_eq(b.cells[4], Board.VOID, "void stays")
	assert_eq(b.cells[5], Board.make(0), "tile above the cloud segment does not move")
	assert_true(Board.is_locked(b.cells[8]), "cloud stays")


func test_refill_order_and_no_empty_cells() -> void:
	var b := _gravity_board()
	Gravity.apply(b)
	var tiles := Refill.fill(b, b.rng)
	assert_eq(tiles.map(func(t): return t["cell"]), [0, 10, 7, 11], "columns ascending, segments bottom first, cells bottom first")
	assert_eq(tiles.map(func(t): return t["from_row"]), [-1, 1, 0, 2])
	for v in b.cells:
		assert_ne(v, Board.EMPTY)
	assert_eq(b.cells[4], Board.VOID)
	assert_true(Board.is_locked(b.cells[8]))


func _run_cells(board: Board) -> Dictionary:
	var out: Dictionary = {}
	for g in Matcher.find(board):
		for c in g.cells:
			out[c] = true
	return out


func test_refill_and_retheme_never_make_a_run_1000_seeds() -> void:
	# Falling tiles may meet and cascade (by design). Refill and retheme must not be the cause of a run.
	var cfg := MatchHelpers.shaped_config(MatchHelpers.CONCEPTS)
	var failures: int = 0
	for s in 1000:
		var b := Generator.generate(cfg, PackedInt32Array([0, 1, 2]), s, -1)
		var r := Mulberry32.new(s + 77)
		for i in b.cells.size():
			if Board.is_matchable(b.cells[i]) and r.next_int(3) == 0:
				b.cells[i] = Board.EMPTY
		Gravity.apply(b)
		var tiles := Refill.fill(b, b.rng)
		var in_run := _run_cells(b)
		for t in tiles:
			if in_run.has(t["cell"]):
				failures += 1
		for v in b.cells:
			if v == Board.EMPTY:
				failures += 1
		var before := _run_cells(b)
		var steps := b.retheme(PackedInt32Array([1, 2, 3]))
		var after := _run_cells(b)
		if not steps.is_empty():
			for ch in steps[0]["changes"]:
				if after.has(ch["cell"]):
					failures += 1
		for c in after:
			if not before.has(c) and not _changed(steps, c):
				failures += 1
		for v in b.cells:
			if v >= 0 and Board.kind_of(v) == 0:
				failures += 1
	assert_eq(failures, 0)


func _changed(steps: Array, cell: int) -> bool:
	if steps.is_empty():
		return false
	for ch in steps[0]["changes"]:
		if ch["cell"] == cell:
			return true
	return false


func test_retheme_replaces_only_tiles_outside_palette() -> void:
	var b := MatchHelpers.board_from(["0 1 2 3 4", "2 3 4 0 1", "4 0 1 2 3"], true, 3)
	var steps := b.retheme(PackedInt32Array([1, 2]))
	assert_eq(steps.size(), 1)
	assert_eq(steps[0]["t"], "retheme")
	for v in b.cells:
		assert_ne(Board.kind_of(v), 0, "kind 0 left the palette")
	assert_eq(b.cells[1], Board.make(1), "kind 1 stays")
	assert_eq(b.cells[3], Board.make(3), "fillers stay")
	assert_eq(b.retheme(PackedInt32Array([1, 2])), [], "nothing left to change")


func test_cascade_chain_count_matches_fixture() -> void:
	for case in MatchHelpers.load_json("score_cases.json"):
		if case["name"] != "4_run_then_3_cascade":
			continue
		var board := MatchHelpers.board_from(case["rows"], case["specials"])
		var res := Resolver.resolve(board, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), 0)
		var waves: Array = res.steps.filter(func(s): return s["t"] == "score").map(func(s): return s["wave"])
		assert_eq(waves.slice(0, 2), [1, 2])
		assert_eq(waves, range(1, waves.size() + 1), "waves are numbered 1..n")
		assert_true(Matcher.find(res.board).is_empty(), "board is stable at the end")
