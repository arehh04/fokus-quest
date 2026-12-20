extends GutTest
## Learning contract: clue list, palette, one reshuffle per apply, set_kinds.

const IDS: Array = ["c0", "c1", "c2", "c3"]


func _start(clues: Array, option_count: int = 3, seed_value: int = 4) -> ClueController:
	return ClueController.start(MatchHelpers.full_config(7, 7, IDS), IDS, clues, option_count, seed_value)


func _correct_resolution(cc: ClueController) -> Resolution:
	var m: Variant = HintFinder.first_target_move(cc.board, cc.target_kind())
	return Resolver.resolve(cc.board, m["a"], m["b"], cc.target_kind())


func test_board_seed_formula() -> void:
	assert_eq(ClueController.board_seed(100, "attempt-1", "play"), 100 ^ StableHash.of("attempt-1:play"))


func test_palette_is_target_plus_distractors_ordered_by_hash() -> void:
	var cc := _start(["c2"], 3)
	assert_eq(cc.k, 3)
	var p := cc.palette_for(2)
	assert_eq(p.size(), 3)
	assert_true(p.has(2))
	var others: Array = [0, 1, 3]
	others.sort_custom(func(a, b): return StableHash.of("c2" + IDS[a]) < StableHash.of("c2" + IDS[b]))
	var want: Array = [2, others[0], others[1]]
	want.sort()
	assert_eq(Array(p), want)


func test_single_clue_board_has_a_distractor() -> void:
	var cc := ClueController.start(MatchHelpers.full_config(7, 7, IDS, true, 2), IDS, ["c1"], 1, 6)
	assert_eq(cc.k, 2)
	assert_eq(cc.board.palette.size(), 2)


func test_correct_answer_advances_clue_and_emits_clue_step() -> void:
	var cc := _start(["c0", "c1"])
	var out := cc.apply(_correct_resolution(cc))
	assert_true(out.answer["correct"])
	assert_eq(out.answer["item_id"], "c0")
	assert_eq(out.answer["chosen_item_id"], "c0")
	assert_true(out.clue_changed)
	assert_false(out.finished)
	assert_eq(cc.current_clue_id(), "c1")
	assert_eq(out.steps[0], {"t": "clue", "concept_id": "c1"})
	assert_true(HintFinder.has_target_move(cc.board, 1))
	for v in cc.board.cells:
		assert_true(cc.board.palette.has(Board.kind_of(v)) or cc.board.is_filler(Board.kind_of(v)))


func test_last_correct_answer_finishes() -> void:
	var cc := _start(["c0"])
	var out := cc.apply(_correct_resolution(cc))
	assert_true(out.finished)
	assert_false(out.clue_changed)
	assert_eq(cc.target_kind(), -1)


func test_invalid_swap_dispatches_nothing() -> void:
	var cc := _start(["c0", "c1"])
	var res := Resolver.resolve(cc.board, Vector2i(0, 0), Vector2i(2, 2), 0)
	var out := cc.apply(res)
	assert_null(out.answer)
	assert_eq(out.steps, [])
	assert_false(out.clue_changed or out.finished)


func test_wrong_try_reports_chosen_concept_and_keeps_clue() -> void:
	# Find a seed where the first available move forms a wrong concept group.
	for s in 200:
		var cc := _start(["c0", "c1"], 3, s)
		for m in HintFinder.find_moves(cc.board):
			var kind: int = m["answer_kind"]
			if kind >= 0 and kind != cc.target_kind():
				var res := Resolver.resolve(cc.board, m["a"], m["b"], cc.target_kind())
				if res.answer == null or res.answer["correct"]:
					continue
				var out := cc.apply(res)
				assert_false(out.answer["correct"])
				assert_eq(out.answer["item_id"], "c0")
				assert_eq(out.answer["chosen_item_id"], IDS[res.answer["concept_kind"]])
				assert_eq(cc.index, 0)
				assert_false(out.clue_changed)
				return
	fail_test("no wrong-concept move found in 200 seeds")


func test_filler_only_swap_gives_no_outcome_answer() -> void:
	for case in MatchHelpers.load_json("answer_cases.json"):
		if case["name"] != "filler_only_no_answer":
			continue
		var cc := _start(["c0"])
		var board := MatchHelpers.board_from(case["rows"], true)
		cc.board = board
		var out := cc.apply(Resolver.resolve(board, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), 0))
		assert_null(out.answer)
		assert_false(out.finished)


func test_set_kinds_reduces_concept_kinds_on_board() -> void:
	var cc := _start(["c0", "c1"], 3)
	var steps := cc.set_kinds(2)
	assert_eq(cc.board.palette.size(), 2)
	for v in cc.board.cells:
		var k: int = Board.kind_of(v)
		assert_true(cc.board.is_filler(k) or cc.board.palette.has(k))
	assert_true(Reshuffle.invariants_ok(cc.board, cc.target_kind()))
	assert_true(steps.is_empty() or steps[0]["t"] in ["retheme", "reshuffle"])
	cc.set_kinds(9)
	assert_eq(cc.k, cc.max_k, "k never exceeds the level maximum")
