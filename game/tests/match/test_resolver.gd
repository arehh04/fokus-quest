extends GutTest
## AC-8, AC-12 (canonical answer) and AC-34 (score).


func _resolve(case: Dictionary) -> Resolution:
	var board := MatchHelpers.board_from(case["rows"], case["specials"])
	return Resolver.resolve(board, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), int(case["target"]))


func _steps_of(res: Resolution, t: String) -> Array:
	return res.steps.filter(func(s): return s["t"] == t)


func test_answer_cases_ac12() -> void:
	for case in MatchHelpers.load_json("answer_cases.json"):
		var res := _resolve(case)
		var exp: Dictionary = case["expect"]
		assert_eq(res.valid, exp["valid"], case["name"] + ": valid")
		if exp["answer"] == null:
			assert_null(res.answer, case["name"] + ": no answer")
			assert_eq(_steps_of(res, "answer").size(), 0, case["name"] + ": no answer step")
		else:
			assert_not_null(res.answer, case["name"] + ": answer")
			if res.answer != null:
				assert_eq(res.answer["correct"], exp["answer"]["correct"], case["name"] + ": correct")
				assert_eq(res.answer["concept_kind"], int(exp["answer"]["concept_kind"]), case["name"] + ": concept")
			assert_eq(_steps_of(res, "answer").size(), 1, case["name"] + ": exactly one answer step")
		if exp.has("score_delta"):
			assert_eq(res.score_delta, int(exp["score_delta"]), case["name"] + ": score")


func test_invalid_swap_leaves_board_unchanged_and_draws_nothing() -> void:
	var case: Dictionary = MatchHelpers.load_json("answer_cases.json")[0]
	var board := MatchHelpers.board_from(case["rows"], true, 7)
	var before: String = board.to_json()
	var res := Resolver.resolve(board, Vector2i(0, 0), Vector2i(1, 0), 0)
	assert_false(res.valid)
	assert_eq(res.reason, "no_match")
	assert_eq(res.board.to_json(), before)
	assert_eq(board.to_json(), before)
	assert_eq(res.steps.size(), 1)
	assert_eq(res.steps[0]["t"], "reject")
	assert_eq(res.score_delta, 0)


func test_cascade_waves_never_answer() -> void:
	for case in MatchHelpers.load_json("answer_cases.json"):
		if case["name"] != "cascade_never_answers":
			continue
		var res := _resolve(case)
		var clears: Array = _steps_of(res, "clear")
		assert_true(clears.size() >= 2, "a second wave exists")
		assert_eq(clears[0]["kind"], int(case["expect"]["first_wave_kind"]))
		assert_eq(clears[0]["wave"], 1)
		assert_eq(clears[1]["kind"], int(case["expect"]["second_wave_kind"]))
		assert_eq(clears[1]["wave"], 2)
		assert_null(res.answer, "the second wave completes the target run but never answers")


func test_special_swap_fires_without_answer() -> void:
	for case in MatchHelpers.load_json("answer_cases.json"):
		if case["name"] != "special_swap_without_group_no_answer":
			continue
		var res := _resolve(case)
		assert_eq(_steps_of(res, "special_fire").size(), int(case["expect"]["specials_fired"]))
		assert_eq(_steps_of(res, "score")[0]["delta"], int(case["expect"]["first_delta"]))


func test_score_fixtures_ac34() -> void:
	for case in MatchHelpers.load_json("score_cases.json"):
		var res := _resolve(case)
		var deltas: Array = _steps_of(res, "score").map(func(s): return s["delta"])
		var want: Array = case["wave_deltas"]
		for i in want.size():
			assert_eq(deltas[i], int(want[i]), case["name"] + ": wave %d" % (i + 1))
		var total: int = 0
		for d in deltas:
			total += d
		assert_eq(res.score_delta, total, case["name"] + ": score_delta is the sum of waves")
		assert_eq(res.board.score, total, case["name"] + ": board total")
	# 3-run in the top row has no cascade: exactly 30.
	var plain: Dictionary = MatchHelpers.load_json("score_cases.json")[0]
	assert_eq(_resolve(plain).score_delta, 30)


func test_score_restarts_with_each_board() -> void:
	var cfg := MatchHelpers.full_config(5, 5, MatchHelpers.CONCEPTS)
	var b := Generator.generate(cfg, PackedInt32Array([0, 1, 2]), 3, 0)
	assert_eq(b.score, 0)


func test_score_wave_points_formula() -> void:
	assert_eq(Score.wave_points(3, 1, 0), 30)
	assert_eq(Score.wave_points(4, 1, 0), 40)
	assert_eq(Score.wave_points(3, 2, 0), 60)
	assert_eq(Score.wave_points(5, 1, 1), 70)


func test_resolution_and_outcome_carry_no_reward_fields_ac13() -> void:
	var banned := ["star", "xp", "reward"]
	for obj in [Resolution.new(), ClueOutcome.new()]:
		for p in obj.get_property_list():
			for word in banned:
				assert_false(String(p["name"]).to_lower().contains(word), "%s has a reward-like field" % p["name"])
	var outcome := ClueOutcome.new()
	assert_false("score" in outcome, "ClueOutcome has no score field")
